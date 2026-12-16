import { GOOGLE_CLIENT_ID } from '../config'
import { supabase } from './supabase'

/**
 * Arquivos no Google Drive de quem usa o app.
 *
 * Usa só o acesso "drive.file": o app enxerga apenas o que ele mesmo enviou, numa pasta chamada MeuUniverso.
 * O acesso é pedido direto ao Google pelo navegador (token válido por 1 hora). Nenhum segredo fica no código.
 */

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER_NAME = 'MeuUniverso'
const FOLDER_MIME = 'application/vnd.google-apps.folder'
export const MAX_BYTES = 100 * 1024 * 1024

export type DriveErrorCode = 'configuracao' | 'rede' | 'recusado' | 'expirou' | 'api-desligada' | 'sem-espaco' | 'outro'

export class DriveError extends Error {
  constructor(
    public code: DriveErrorCode,
    message: string,
  ) {
    super(message)
  }
}

export interface Sent {
  drive_id: string
  link: string
}

export interface DriveApi {
  /** Já existe permissão válida? Quando não, é preciso chamar connect() a partir de um clique. */
  connected(): boolean
  connect(): Promise<void>
  upload(file: File, progress: (fraction: number) => void): Promise<Sent>
  /** Move o arquivo para a lixeira do Drive (volta em até 30 dias). */
  trash(driveId: string): Promise<void>
  subscribe(listener: () => void): () => void
}

// --- Google Identity Services (só os tipos de que precisamos) ------------------------------------------------------

interface TokenResponse {
  access_token?: string
  expires_in?: string | number
  error?: string
}
interface TokenClient {
  requestAccessToken(options?: { prompt?: string }): void
}
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string
        scope: string
        callback(response: TokenResponse): void
        error_callback(error: { type?: string }): void
      }): TokenClient
    }
  }
}
declare global {
  interface Window {
    google?: Gis
  }
}

// --- Google de verdade ---------------------------------------------------------------------------------------------

function createRealDrive(): DriveApi {
  let token: { value: string; expires: number } | null = null
  let folderId: string | null = null
  let script: Promise<void> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((l) => l())

  const valid = () => !!token && token.expires - 60_000 > Date.now()

  function loadScript() {
    script ??= new Promise<void>((resolve, reject) => {
      if (window.google?.accounts?.oauth2) return resolve()
      const el = document.createElement('script')
      el.src = 'https://accounts.google.com/gsi/client'
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => {
        script = null
        reject(new DriveError('rede', 'Não foi possível falar com o Google. Verifique a conexão.'))
      }
      document.head.append(el)
    })
    return script
  }

  function forget() {
    token = null
    folderId = null
    clearTimeout(timer)
    notify()
  }

  async function connect() {
    if (valid()) return
    if (!GOOGLE_CLIENT_ID) throw new DriveError('configuracao', 'O envio de arquivos ainda não foi configurado neste app.')
    await loadScript()
    await new Promise<void>((resolve, reject) => {
      const client = window.google!.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: SCOPE,
        callback(response) {
          if (!response.access_token) {
            return reject(new DriveError('recusado', 'O Google não liberou o acesso ao seu Drive.'))
          }
          token = { value: response.access_token, expires: Date.now() + Number(response.expires_in ?? 3600) * 1000 }
          clearTimeout(timer)
          timer = setTimeout(forget, Math.max(token.expires - Date.now() - 60_000, 0))
          notify()
          resolve()
        },
        error_callback(error) {
          reject(
            new DriveError(
              'recusado',
              error.type === 'popup_failed_to_open'
                ? 'O navegador bloqueou a janela do Google. Permita janelas deste site e tente de novo.'
                : 'A janela do Google foi fechada antes de liberar o acesso.',
            ),
          )
        },
      })
      client.requestAccessToken({ prompt: '' })
    })
  }

  async function call(url: string, init: RequestInit = {}): Promise<Response> {
    if (!valid()) throw new DriveError('expirou', 'A permissão do Google Drive expirou. Conecte de novo.')
    let response: Response
    try {
      response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token!.value}` } })
    } catch {
      throw new DriveError('rede', 'Sem conexão com o Google Drive.')
    }
    if (response.ok) return response
    throw await failure(response.status, await response.text().catch(() => ''))
  }

  async function failure(status: number, body: string): Promise<DriveError> {
    if (status === 401) {
      forget()
      return new DriveError('expirou', 'A permissão do Google Drive expirou. Conecte de novo.')
    }
    if (status === 403 && /accessNotConfigured|has not been used|is disabled/i.test(body)) {
      return new DriveError('api-desligada', 'A API do Google Drive está desligada no projeto do Google. Veja docs/CONFIGURACAO.md.')
    }
    if (/storageQuotaExceeded|quotaExceeded/i.test(body)) {
      return new DriveError('sem-espaco', 'O seu Google Drive está sem espaço livre.')
    }
    return new DriveError('outro', `O Google Drive recusou o pedido (${status}).`)
  }

  async function ensureFolder() {
    if (folderId) return folderId
    const q = `name = '${FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`
    const found = await (
      await call(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`)
    ).json()
    folderId = found.files?.[0]?.id ?? null
    if (!folderId) {
      const created = await (
        await call('https://www.googleapis.com/drive/v3/files?fields=id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }),
        })
      ).json()
      folderId = created.id as string
    }
    return folderId
  }

  return {
    connected: valid,
    connect,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },

    async upload(file, progress) {
      const parent = await ensureFolder()
      const mime = file.type || 'application/octet-stream'
      // 1) Abre uma sessão de envio; 2) manda o arquivo, acompanhando o andamento.
      const start = await call('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': mime,
          'X-Upload-Content-Length': String(file.size),
        },
        body: JSON.stringify({ name: file.name, mimeType: mime, parents: [parent] }),
      })
      const location = start.headers.get('Location')
      if (!location) throw new DriveError('outro', 'O Google Drive não iniciou o envio.')

      return new Promise<Sent>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('PUT', location)
        xhr.setRequestHeader('Content-Type', mime)
        xhr.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total)
        xhr.onerror = () => reject(new DriveError('rede', 'A conexão caiu durante o envio.'))
        xhr.onload = async () => {
          if (xhr.status < 200 || xhr.status >= 300) return reject(await failure(xhr.status, xhr.responseText))
          try {
            const done = JSON.parse(xhr.responseText)
            if (!done.id || !done.webViewLink) throw new Error()
            progress(1)
            resolve({ drive_id: done.id, link: done.webViewLink })
          } catch {
            reject(new DriveError('outro', 'O Google Drive respondeu de um jeito inesperado.'))
          }
        }
        xhr.send(file)
      })
    },

    async trash(driveId) {
      await call(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveId)}?fields=id`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true }),
      })
    },
  }
}

// --- Demonstração: nada sai do navegador ---------------------------------------------------------------------------

function createDemoDrive(): DriveApi {
  return {
    connected: () => true,
    async connect() {},
    subscribe: () => () => {},
    async upload(_file, progress) {
      for (const step of [0.25, 0.6, 1]) {
        await new Promise((r) => setTimeout(r, 250))
        progress(step)
      }
      return { drive_id: `demo-${crypto.randomUUID()}`, link: '' }
    },
    async trash() {},
  }
}

export const realDrive = createRealDrive()
/** Na demonstração (sem Supabase) o envio é só simulado. */
export const drive: DriveApi = supabase ? realDrive : createDemoDrive()
export const isDemoDrive = !supabase

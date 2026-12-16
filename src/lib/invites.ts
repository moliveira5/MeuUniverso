import { supabase } from './supabase'

export interface Invite {
  email: string
  is_admin: boolean
  created_at: string
}

/** Mesmo formato exigido pelo banco: algo@dominio.ext, sem espaços, até 254 caracteres. */
export const validEmail = (value: string) => value.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)

export const cleanEmail = (value: string) => value.trim().toLowerCase()

// No modo demonstração a lista fica no navegador, só para ver a tela funcionando.
const KEY = 'mu:demo:invites'
function demoList(): Invite[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Invite[] | null
    if (stored) return stored
  } catch {
    /* lista inválida: recomeça */
  }
  const seed: Invite[] = [{ email: 'voce@exemplo.com', is_admin: true, created_at: new Date().toISOString() }]
  localStorage.setItem(KEY, JSON.stringify(seed))
  return seed
}
const saveDemo = (list: Invite[]) => localStorage.setItem(KEY, JSON.stringify(list))

/** O banco responde com códigos curtos; aqui viram frases para a pessoa. */
export function inviteMessage(error: unknown): string {
  const text = String((error as { message?: string } | null)?.message ?? error ?? '')
  if (text.includes('invalid_email')) return 'Esse e-mail não parece válido. Confira e tente de novo.'
  if (text.includes('limit_reached')) return 'Chegou ao limite de 100 pessoas autorizadas.'
  if (text.includes('cannot_remove_admin')) return 'Administradores não podem ser removidos por aqui.'
  if (text.includes('forbidden')) return 'Só administradores podem gerenciar convites.'
  return 'Não foi possível concluir. Verifique a conexão e tente de novo.'
}

async function call<T>(name: string, args?: Record<string, string>): Promise<T> {
  if (!supabase) throw new Error('sem conexão')
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data as T
}

/** Falso em caso de erro: quem não puder confirmar que é administrador não vê a tela. */
export async function isAdmin(): Promise<boolean> {
  if (!supabase) return true
  try {
    return (await call<boolean>('is_admin')) === true
  } catch {
    return false
  }
}

export async function listInvites(): Promise<Invite[]> {
  if (!supabase) return demoList()
  return call<Invite[]>('list_invites')
}

export async function inviteUser(email: string): Promise<void> {
  if (!supabase) {
    const list = demoList()
    if (!list.some((item) => item.email === email)) saveDemo([...list, { email, is_admin: false, created_at: new Date().toISOString() }])
    return
  }
  await call<null>('invite_user', { p_email: email })
}

export async function revokeUser(email: string): Promise<void> {
  if (!supabase) {
    const list = demoList()
    if (list.some((item) => item.email === email && item.is_admin)) throw new Error('cannot_remove_admin')
    saveDemo(list.filter((item) => item.email !== email))
    return
  }
  await call<null>('revoke_user', { p_email: email })
}

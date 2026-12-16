import { useRef, useState, type DragEvent } from 'react'
import { Cloud, FileText, Upload, X } from 'lucide-react'
import { drive, DriveError, MAX_BYTES } from '../lib/drive'
import { formatSize } from '../lib/files'
import { useDrive } from '../state/useDrive'
import { useFileManager } from '../state/useFileManager'
import { useFiles } from '../state/studyData'
import { CollectionStatus } from './CollectionStatus'
import { FileList } from './FileList'

interface Job {
  key: string
  name: string
  progress: number
  error?: string
}

/** Aba "Arquivos" dentro de um estudo: envia para o Google Drive e lista o que já foi enviado. */
export function StudyFiles({ menuId }: { menuId: string }) {
  const collection = useFiles()
  const { connected, connecting, connect, error: connectError, demo } = useDrive()
  const { remove, notice, clearNotice } = useFileManager()
  const [jobs, setJobs] = useState<Job[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const mine = collection.items.filter((f) => f.menu_id === menuId)

  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seus arquivos" />

  const patch = (key: string, change: Partial<Job>) => setJobs((list) => list.map((j) => (j.key === key ? { ...j, ...change } : j)))
  const drop = (key: string) => setJobs((list) => list.filter((j) => j.key !== key))

  async function send(list: FileList | File[]) {
    clearNotice()
    // Um de cada vez: a conexão fica para o arquivo em andamento.
    for (const file of Array.from(list)) {
      const key = crypto.randomUUID()
      setJobs((all) => [...all, { key, name: file.name, progress: 0 }])
      if (file.size > MAX_BYTES) {
        patch(key, { error: `Passa de ${formatSize(MAX_BYTES)}, o limite por arquivo aqui.` })
        continue
      }
      let sent
      try {
        sent = await drive.upload(file, (progress) => patch(key, { progress }))
      } catch (e) {
        patch(key, { error: e instanceof DriveError ? e.message : 'Não foi possível enviar este arquivo.' })
        continue
      }
      try {
        await collection.save({
          id: crypto.randomUUID(),
          menu_id: menuId,
          drive_id: sent.drive_id,
          name: file.name,
          mime: file.type,
          size: file.size,
          link: sent.link,
          created_at: new Date().toISOString(),
        })
        drop(key)
      } catch {
        // Não deixa um arquivo órfão no Drive.
        await drive.trash(sent.drive_id).catch(() => {})
        patch(key, { error: 'O arquivo foi enviado, mas não foi registrado no app. Tente de novo.' })
      }
    }
  }

  function dropped(event: DragEvent) {
    event.preventDefault()
    setOver(false)
    if (connected && event.dataTransfer.files.length) void send(event.dataTransfer.files)
  }

  const action = connected ? (
    <button type="button" className="botao principal" onClick={() => input.current?.click()}>
      <Upload size={18} /> Enviar arquivo
    </button>
  ) : (
    <button type="button" className="botao principal" onClick={connect} disabled={connecting}>
      <Cloud size={18} /> {connecting ? 'Aguardando o Google…' : 'Conectar ao Google Drive'}
    </button>
  )

  return (
    <div
      className={over ? 'arquivos-area soltando' : 'arquivos-area'}
      onDragOver={(e) => {
        if (!connected) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={dropped}
    >
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void send(e.target.files)
          e.target.value = ''
        }}
      />

      {demo && <p className="dica">Modo demonstração: o envio é simulado, e nada vai para o Google Drive.</p>}
      {connectError && (
        <p className="erro" role="alert">
          {connectError}
        </p>
      )}

      {jobs.length > 0 && (
        <ul className="envios" aria-label="Envios em andamento">
          {jobs.map((job) => (
            <li key={job.key} className={job.error ? 'falhou' : undefined}>
              <span>
                <strong>{job.name}</strong>
                {job.error ? (
                  <small role="alert">{job.error}</small>
                ) : (
                  <progress value={job.progress} max={1} aria-label={`Enviando ${job.name}`} />
                )}
              </span>
              {job.error && (
                <button type="button" className="botao-icone" onClick={() => drop(job.key)} aria-label={`Dispensar aviso de ${job.name}`}>
                  <X size={18} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {notice && (
        <p className="aviso-simples" role="status">
          {notice}
        </p>
      )}

      {mine.length ? (
        <>
          <div className="barra-acoes">{action}</div>
          <FileList files={mine} onRemove={remove} />
        </>
      ) : (
        <section className="vazio">
          <FileText size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum arquivo neste estudo</h2>
          <p>
            Os arquivos ficam no seu Google Drive, na pasta MeuUniverso. O app só enxerga o que ele mesmo enviou. Arraste
            arquivos para cá ou use o botão.
          </p>
          {action}
        </section>
      )}
    </div>
  )
}

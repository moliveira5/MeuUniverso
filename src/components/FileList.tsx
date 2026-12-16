import { useState } from 'react'
import { ExternalLink, Trash2 } from 'lucide-react'
import { dayLabel, formatSize, iconForFile } from '../lib/files'
import type { FileItem } from '../lib/types'

interface Props {
  files: FileItem[]
  onRemove(file: FileItem): Promise<void>
}

export function FileList({ files, onRemove }: Props) {
  return (
    <ul className="arquivos">
      {files.map((file) => (
        <FileRow key={file.id} file={file} onRemove={onRemove} />
      ))}
    </ul>
  )
}

function FileRow({ file, onRemove }: { file: FileItem; onRemove(file: FileItem): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const Icon = iconForFile(file.mime, file.name)

  async function remove() {
    setBusy(true)
    setFailed(false)
    try {
      await onRemove(file)
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  const body = (
    <>
      <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
      <span>
        <strong>{file.name}</strong>
        <small>
          {formatSize(file.size)} · {dayLabel(file.created_at)}
          {file.link && <ExternalLink size={13} aria-label="abre no Google Drive, em nova aba" />}
        </small>
      </span>
    </>
  )

  return (
    <li>
      {file.link ? (
        <a href={file.link} target="_blank" rel="noopener noreferrer">
          {body}
        </a>
      ) : (
        <div className="arquivo-demo" title="Na demonstração o arquivo não é enviado de verdade">
          {body}
        </div>
      )}
      {confirming ? (
        <div className="arquivo-confirma" role="group" aria-label={`Remover ${file.name}`}>
          <p>Remover do app? O arquivo vai para a lixeira do seu Drive.</p>
          <button type="button" className="botao perigo" onClick={remove} disabled={busy}>
            Remover
          </button>
          <button type="button" className="botao" onClick={() => setConfirming(false)} disabled={busy}>
            Manter
          </button>
          {failed && <p className="erro">Não foi possível remover. Tente de novo.</p>}
        </div>
      ) : (
        <button type="button" className="botao-icone" onClick={() => setConfirming(true)} aria-label={`Remover ${file.name}`}>
          <Trash2 size={18} />
        </button>
      )}
    </li>
  )
}

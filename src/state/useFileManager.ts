import { useState } from 'react'
import { drive } from '../lib/drive'
import type { FileItem } from '../lib/types'
import { useFiles } from './studyData'

/** Remover um arquivo: tira do app e manda para a lixeira do Drive (ainda dá para recuperar lá). */
export function useFileManager() {
  const files = useFiles()
  const [notice, setNotice] = useState('')

  async function remove(file: FileItem) {
    setNotice('')
    let trashed = true
    try {
      await drive.trash(file.drive_id)
    } catch {
      trashed = false
    }
    await files.remove(file.id)
    setNotice(
      trashed
        ? `“${file.name}” saiu do app e está na lixeira do seu Google Drive, de onde dá para recuperar por 30 dias.`
        : `“${file.name}” saiu do app, mas continua no seu Google Drive: não foi possível movê-lo para a lixeira.`,
    )
  }

  return { remove, notice, clearNotice: () => setNotice('') }
}

import { File, FileArchive, FileImage, FileMusic, Presentation, FileSpreadsheet, FileText, FileVideoCamera, type LucideIcon } from 'lucide-react'

/** "1,2 MB", "340 KB". */
export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: value < 10 ? 1 : 0 })} ${units[unit]}`
}

export function iconForFile(mime: string, name: string): LucideIcon {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (mime.startsWith('image/')) return FileImage
  if (mime.startsWith('audio/')) return FileMusic
  if (mime.startsWith('video/')) return FileVideoCamera
  if (/sheet|excel|csv/.test(mime) || ['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return FileSpreadsheet
  if (/presentation|powerpoint/.test(mime) || ['ppt', 'pptx', 'odp'].includes(ext)) return Presentation
  if (/zip|compressed|tar|rar|7z/.test(mime) || ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return FileArchive
  if (mime === 'application/pdf' || mime.startsWith('text/') || /word|document/.test(mime) || ['pdf', 'doc', 'docx', 'txt', 'md', 'odt', 'rtf'].includes(ext)) {
    return FileText
  }
  return File
}

export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

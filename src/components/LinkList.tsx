import { ExternalLink, Pencil } from 'lucide-react'
import type { LinkItem } from '../lib/types'
import { hostOf } from '../lib/url'

export function LinkList({ links, onEdit }: { links: LinkItem[]; onEdit(link: LinkItem): void }) {
  return (
    <ul className="links">
      {links.map((link) => (
        <li key={link.id}>
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <strong>{link.title}</strong>
            <small>
              {hostOf(link.url)} <ExternalLink size={13} aria-label="abre em nova aba" />
            </small>
            {link.note && <p>{link.note}</p>}
          </a>
          <button type="button" className="botao-icone" onClick={() => onEdit(link)} aria-label={`Editar ${link.title}`}>
            <Pencil size={18} />
          </button>
        </li>
      ))}
    </ul>
  )
}

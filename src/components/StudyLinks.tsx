import { useState } from 'react'
import { Link2, Plus } from 'lucide-react'
import type { LinkItem } from '../lib/types'
import { useLinks } from '../state/studyData'
import { CollectionStatus } from './CollectionStatus'
import { LinkEditor } from './LinkEditor'
import { LinkList } from './LinkList'

/** Aba "Links" dentro de um estudo. */
export function StudyLinks({ menuId }: { menuId: string }) {
  const collection = useLinks()
  // undefined = fechado, null = novo link
  const [editing, setEditing] = useState<LinkItem | null | undefined>(undefined)
  const mine = collection.items.filter((l) => l.menu_id === menuId)

  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seus links" />

  const add = (
    <button type="button" className="botao principal" onClick={() => setEditing(null)}>
      <Plus size={18} /> Novo link
    </button>
  )

  return (
    <>
      {mine.length ? (
        <>
          <div className="barra-acoes">{add}</div>
          <LinkList links={mine} onEdit={setEditing} />
        </>
      ) : (
        <section className="vazio">
          <Link2 size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum link neste estudo</h2>
          <p>Salve sites, vídeos e artigos. Eles também aparecem em Meus Links.</p>
          {add}
        </section>
      )}
      {editing !== undefined && <LinkEditor link={editing} menuId={menuId} onClose={() => setEditing(undefined)} />}
    </>
  )
}

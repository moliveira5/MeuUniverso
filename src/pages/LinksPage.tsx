import { useState } from 'react'
import { Link2, Plus, Search } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { LinkEditor } from '../components/LinkEditor'
import { LinkList } from '../components/LinkList'
import { NoStudies } from '../components/NoStudies'
import { StudyGroup } from '../components/StudyGroup'
import type { LinkItem } from '../lib/types'
import { useMenus } from '../state/menus'
import { useLinks } from '../state/studyData'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Todos os links, de todos os estudos. */
export function LinksPage() {
  const { menus } = useMenus()
  const collection = useLinks()
  const { items: links, status } = collection
  const [editing, setEditing] = useState<LinkItem | null | undefined>(undefined)
  const [search, setSearch] = useState('')

  const term = plain(search.trim())
  const found = links.filter((l) => plain(`${l.title} ${l.url} ${l.note}`).includes(term))
  const groups = menus
    .map((menu) => ({ menu, links: found.filter((l) => l.menu_id === menu.id) }))
    .filter((g) => g.links.length)

  const add = (
    <button type="button" className="botao principal" onClick={() => setEditing(null)}>
      <Plus size={18} /> Novo link
    </button>
  )

  return (
    <div className="pagina media">
      <header className="pagina-topo">
        <div>
          <h1>Meus Links</h1>
          <p>Os links de todos os seus estudos.</p>
        </div>
        {menus.length > 0 && status === 'ready' && links.length > 0 && add}
      </header>

      {menus.length === 0 ? (
        <NoStudies what="Os links ficam guardados dentro de um estudo." />
      ) : status !== 'ready' ? (
        <CollectionStatus of={collection} name="seus links" />
      ) : links.length === 0 ? (
        <section className="vazio">
          <Link2 size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum link salvo</h2>
          <p>Salve sites, vídeos e artigos e escolha a qual estudo cada um pertence.</p>
          {add}
        </section>
      ) : (
        <>
          <label className="busca">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nos links"
              aria-label="Buscar nos links"
            />
          </label>
          {groups.length === 0 && <p className="dica">Nenhum link encontrado para “{search.trim()}”.</p>}
          {groups.map(({ menu, links }) => (
            <StudyGroup key={menu.id} menu={menu} tool="links">
              <LinkList links={links} onEdit={setEditing} />
            </StudyGroup>
          ))}
        </>
      )}

      {editing !== undefined && <LinkEditor link={editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

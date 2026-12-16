import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { readTable } from '../lib/backup'
import { buildIndex, highlight, KIND_LABEL, KIND_ORDER, search, type Kind } from '../lib/search'
import type { NotePage } from '../lib/types'
import { useMenus } from '../state/menus'
import { useFiles, useGoals, useLinks, useMaps, useNotebooks, useSessions } from '../state/studyData'

const PER_GROUP = 12

function Marked({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((part, i) =>
        part.match ? (
          <mark key={i}>{part.text}</mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  )
}

/** Procura em tudo: estudos, cadernos (inclusive o texto das páginas), mapas, metas, links, arquivos e horários. */
export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const { menus } = useMenus()
  const { items: notebooks } = useNotebooks()
  const { items: maps } = useMaps()
  const { items: links } = useLinks()
  const { items: files } = useFiles()
  const { items: goals } = useGoals()
  const { items: sessions } = useSessions()
  const [pages, setPages] = useState<NotePage[]>([])
  const [pagesState, setPagesState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [open, setOpen] = useState<Partial<Record<Kind, boolean>>>({})
  const input = useRef<HTMLInputElement>(null)

  // O texto das páginas não vem nas listas: é lido uma vez ao abrir a busca.
  useEffect(() => {
    let active = true
    readTable('note_pages').then(
      (rows) => {
        if (!active) return
        setPages(rows as unknown as NotePage[])
        setPagesState('ready')
      },
      () => active && setPagesState('error'),
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => input.current?.focus(), [])

  const entries = useMemo(
    () => buildIndex({ menus, notebooks, pages, maps, links, files, goals, sessions }),
    [menus, notebooks, pages, maps, links, files, goals, sessions],
  )
  const hits = useMemo(() => search(entries, query), [entries, query])
  const menuName = (id: string | null) => menus.find((m) => m.id === id)?.name

  const groups = KIND_ORDER.map((kind) => ({ kind, hits: hits.filter((h) => h.entry.kind === kind) })).filter((g) => g.hits.length)
  const trimmed = query.trim()

  return (
    <div className="pagina media">
      <header className="pagina-topo">
        <div>
          <h1>Buscar</h1>
          <p>Em todos os seus estudos: cadernos, mapas, metas, links, arquivos e horários.</p>
        </div>
      </header>

      <label className="busca">
        <Search size={18} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="O que você procura?"
          aria-label="Buscar em tudo"
        />
      </label>

      {pagesState === 'loading' && trimmed.length >= 2 && <p className="dica">Lendo também o texto dos cadernos…</p>}
      {pagesState === 'error' && <p className="dica">Não foi possível ler o texto dos cadernos agora. Os títulos continuam na busca.</p>}
      {trimmed.length < 2 && <p className="dica">Digite pelo menos duas letras. Acentos e maiúsculas não importam.</p>}
      {trimmed.length >= 2 && hits.length === 0 && pagesState !== 'loading' && <p className="dica">Nada encontrado para “{trimmed}”.</p>}

      {groups.map(({ kind, hits }) => {
        const shown = open[kind] ? hits : hits.slice(0, PER_GROUP)
        return (
          <section className="grupo" key={kind}>
            <h2>
              {KIND_LABEL[kind]} <small>{hits.length}</small>
            </h2>
            <ul className="links resultados">
              {shown.map(({ entry, snippet }) => (
                <li key={entry.key}>
                  <Link to={entry.to}>
                    <strong>
                      <Marked text={entry.title} query={query} />
                    </strong>
                    {snippet && (
                      <p>
                        <Marked text={snippet} query={query} />
                      </p>
                    )}
                    {entry.kind !== 'estudo' && menuName(entry.menuId) && <small>{menuName(entry.menuId)}</small>}
                  </Link>
                </li>
              ))}
            </ul>
            {hits.length > shown.length && (
              <button type="button" className="botao" onClick={() => setOpen((o) => ({ ...o, [kind]: true }))}>
                Mostrar os outros {hits.length - shown.length}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

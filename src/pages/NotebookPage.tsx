import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Plus, Settings2 } from 'lucide-react'
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import { CollectionStatus } from '../components/CollectionStatus'
import { NotebookEditor } from '../components/NotebookEditor'
import { NoteEditor, type Note } from '../components/NoteEditor'
import { PageDetails } from '../components/PageDetails'
import { SaveStatus } from '../components/SaveStatus'
import { SortableList } from '../components/SortableList'
import { WithDraft } from '../components/WithDraft'
import type { Notebook, NotePage } from '../lib/types'
import { useNotebooks, usePages } from '../state/studyData'
import { useAutosave } from '../state/useAutosave'

const twoColumns = matchMedia('(min-width: 768px)')

/** Caderno: lista de páginas ao lado do texto. No celular, uma coisa de cada vez. */
export default function NotebookPage() {
  const { menuId, notebookId, pageId } = useParams()
  const notebooks = useNotebooks()
  const collection = usePages()
  const navigate = useNavigate()
  const [options, setOptions] = useState(false)
  const [error, setError] = useState('')

  if (notebooks.status !== 'ready') return <CollectionStatus of={notebooks} name="seus cadernos" />
  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="suas páginas" />

  // Vale o caderno da página aberta: ela pode ter acabado de mudar de caderno.
  const openPage = collection.items.find((p) => p.id === pageId)
  const notebook = notebooks.items.find((n) => n.id === (openPage?.notebook_id ?? notebookId))
  if (!notebook) return <Navigate to={`/m/${menuId}/cadernos`} replace />

  const base = `/m/${notebook.menu_id}/cadernos/${notebook.id}`
  const pages = collection.items.filter((p) => p.notebook_id === notebook.id)
  if (pageId && !openPage) return <Navigate to={base} replace />
  if (!pageId && pages.length && twoColumns.matches) return <Navigate to={`${base}/${pages[0].id}`} replace />

  async function attempt(action: () => Promise<void>, failure: string) {
    setError('')
    try {
      await action()
    } catch {
      setError(failure)
    }
  }

  const create = () =>
    attempt(async () => {
      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      const position = pages.reduce((max, p) => Math.max(max, p.position + 1), 0)
      await collection.save({ id, notebook_id: notebook.id, title: '', position, created_at: now, updated_at: now })
      navigate(`${base}/${id}`)
    }, 'A página não foi criada. Verifique a conexão e tente de novo.')

  const reorder = (list: NotePage[]) =>
    attempt(
      () => collection.save(...list.map((page, position) => ({ ...page, position }))),
      'A nova ordem não foi salva. Verifique a conexão e tente de novo.',
    )

  return (
    <div className={pageId ? 'caderno tela-cheia com-pagina' : 'caderno tela-cheia'}>
      <aside aria-label="Páginas do caderno">
        <header>
          <Link
            to={`/m/${notebook.menu_id}/cadernos`}
            className="botao-icone"
            aria-label="Voltar aos cadernos do estudo"
            title="Voltar"
          >
            <ArrowLeft size={20} />
          </Link>
          <h1>{notebook.title}</h1>
          <button
            type="button"
            className="botao-icone"
            onClick={() => setOptions(true)}
            aria-label="Opções do caderno"
            title="Opções do caderno"
          >
            <Settings2 size={20} />
          </button>
        </header>
        <div className="caderno-paginas">
          <SortableList
            items={pages.map((page) => ({ id: page.id, label: page.title || 'Sem título', page }))}
            onChange={(list) => void reorder(list.map((i) => i.page))}
          >
            {({ id, label }) => <NavLink to={`${base}/${id}`}>{label}</NavLink>}
          </SortableList>
          {error && (
            <p className="erro" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="botao" onClick={() => void create()}>
            <Plus size={18} /> Nova página
          </button>
        </div>
      </aside>

      <section className="caderno-folha" aria-label="Página">
        {pageId ? (
          <OpenPage key={pageId} id={pageId} notebook={notebook} />
        ) : (
          <p className="estado">{pages.length ? 'Escolha uma página para abrir.' : 'Este caderno ainda não tem páginas.'}</p>
        )}
      </section>

      {options && <NotebookEditor notebook={notebook} menuId={notebook.menu_id} onClose={() => setOptions(false)} />}
    </div>
  )
}

/** Busca a versão mais recente: a página pode ter mudado em outro aparelho. */
function OpenPage({ id, notebook }: { id: string; notebook: Notebook }) {
  const { open } = usePages()
  const [page, setPage] = useState<NotePage | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setFailed(false)
    open(id).then(
      (found) => active && (found ? setPage(found) : setFailed(true)),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [id, attempt, open])

  if (failed) {
    return (
      <div className="estado">
        <p>Não foi possível abrir a página. Verifique a conexão.</p>
        <button type="button" className="botao principal" onClick={() => setAttempt((n) => n + 1)}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!page) return <p className="estado">Abrindo a página…</p>
  return (
    <WithDraft<Note> id={page.id} savedAt={page.updated_at}>
      {(recovered) => <PageEditor initial={page} recovered={recovered} notebook={notebook} />}
    </WithDraft>
  )
}

interface EditorProps {
  initial: NotePage
  recovered: Note | null
  notebook: Notebook
}

function PageEditor({ initial, recovered, notebook }: EditorProps) {
  const { items, save, remove } = usePages()
  const navigate = useNavigate()
  const [details, setDetails] = useState(false)
  const last = useRef(initial)
  const base = `/m/${notebook.menu_id}/cadernos`

  async function store(change: Partial<NotePage>) {
    // A ordem e o caderno podem ter mudado na lista enquanto a página estava aberta.
    const listed = items.find((p) => p.id === initial.id)
    last.current = { ...last.current, ...listed, ...change, updated_at: new Date().toISOString() }
    await save(last.current)
  }

  const autosave = useAutosave(
    initial.id,
    (note: Note) => store({ title: note.title.trim(), content: note.content }),
    recovered,
  )

  return (
    <>
      <header className="folha-topo">
        <Link to={`${base}/${notebook.id}`} className="botao-icone" aria-label="Voltar às páginas" title="Voltar">
          <ArrowLeft size={20} />
        </Link>
        <span>{notebook.title}</span>
        <SaveStatus state={autosave.state} onRetry={() => void autosave.flush()} />
        <button
          type="button"
          className="botao-icone"
          onClick={() => setDetails(true)}
          aria-label="Opções da página"
          title="Opções da página"
        >
          <Settings2 size={20} />
        </button>
      </header>
      <NoteEditor initial={recovered ?? initial} onChange={autosave.change} />
      {details && (
        <PageDetails
          page={items.find((p) => p.id === initial.id) ?? initial}
          notebook={notebook}
          onMove={async (target) => {
            await autosave.flush()
            const end = items.reduce((max, p) => (p.notebook_id === target.id ? Math.max(max, p.position + 1) : max), 0)
            await store({ notebook_id: target.id, position: end })
            navigate(`${base}/${target.id}/${initial.id}`, { replace: true })
          }}
          onDelete={async () => {
            // Nada pode ser gravado depois da exclusão, ou a página voltaria.
            await autosave.flush()
            await remove(initial.id)
            autosave.discard()
            navigate(`${base}/${notebook.id}`, { replace: true })
          }}
          onClose={() => setDetails(false)}
        />
      )}
    </>
  )
}

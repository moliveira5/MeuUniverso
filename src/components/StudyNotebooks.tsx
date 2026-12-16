import { useState } from 'react'
import { ChevronRight, NotebookPen, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useNotebooks, usePages } from '../state/studyData'
import { CollectionStatus } from './CollectionStatus'
import { NotebookEditor } from './NotebookEditor'

/** Aba "Cadernos" dentro de um estudo. */
export function StudyNotebooks({ menuId }: { menuId: string }) {
  const collection = useNotebooks()
  const pages = usePages()
  const [creating, setCreating] = useState(false)
  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seus cadernos" />
  if (pages.status !== 'ready') return <CollectionStatus of={pages} name="suas páginas" />

  const notebooks = collection.items.filter((n) => n.menu_id === menuId)
  const add = (
    <button type="button" className="botao principal" onClick={() => setCreating(true)}>
      <Plus size={18} /> Novo caderno
    </button>
  )

  return (
    <>
      {notebooks.length ? (
        <>
          <div className="barra-acoes">{add}</div>
          <div className="atalhos">
            {notebooks.map((notebook) => {
              const count = pages.items.filter((p) => p.notebook_id === notebook.id).length
              return (
                <Link key={notebook.id} to={`/m/${menuId}/cadernos/${notebook.id}`}>
                  <NotebookPen size={24} strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <strong>{notebook.title}</strong>
                    <small>
                      {count} {count === 1 ? 'página' : 'páginas'}
                    </small>
                  </span>
                  <ChevronRight className="seta" size={18} aria-hidden="true" />
                </Link>
              )
            })}
          </div>
        </>
      ) : (
        <section className="vazio">
          <NotebookPen size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum caderno neste estudo</h2>
          <p>Crie um caderno para cada parte do assunto e divida as anotações em páginas.</p>
          {add}
        </section>
      )}
      {creating && <NotebookEditor notebook={null} menuId={menuId} onClose={() => setCreating(false)} />}
    </>
  )
}

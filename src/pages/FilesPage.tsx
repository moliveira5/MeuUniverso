import { useState } from 'react'
import { FileText, Search } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { FileList } from '../components/FileList'
import { NoStudies } from '../components/NoStudies'
import { StudyGroup } from '../components/StudyGroup'
import { useMenus } from '../state/menus'
import { useFiles } from '../state/studyData'
import { useFileManager } from '../state/useFileManager'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Todos os arquivos, de todos os estudos. O envio é feito dentro de cada estudo. */
export function FilesPage() {
  const { menus } = useMenus()
  const collection = useFiles()
  const { items: files, status } = collection
  const { remove, notice } = useFileManager()
  const [search, setSearch] = useState('')

  const term = plain(search.trim())
  const found = files.filter((f) => plain(f.name).includes(term))
  const groups = menus
    .map((menu) => ({ menu, files: found.filter((f) => f.menu_id === menu.id) }))
    .filter((g) => g.files.length)

  return (
    <div className="pagina media">
      <header className="pagina-topo">
        <div>
          <h1>Meus Arquivos</h1>
          <p>Os arquivos de todos os seus estudos, guardados no seu Google Drive.</p>
        </div>
      </header>

      {menus.length === 0 ? (
        <NoStudies what="Os arquivos ficam guardados dentro de um estudo." />
      ) : status !== 'ready' ? (
        <CollectionStatus of={collection} name="seus arquivos" />
      ) : files.length === 0 ? (
        <section className="vazio">
          <FileText size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum arquivo enviado</h2>
          <p>Abra um estudo e use a aba Arquivos para enviar documentos ao seu Google Drive. Eles aparecem aqui também.</p>
        </section>
      ) : (
        <>
          {notice && (
            <p className="aviso-simples" role="status">
              {notice}
            </p>
          )}
          <label className="busca">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nos arquivos"
              aria-label="Buscar nos arquivos"
            />
          </label>
          {groups.length === 0 && <p className="dica">Nenhum arquivo encontrado para “{search.trim()}”.</p>}
          {groups.map(({ menu, files }) => (
            <StudyGroup key={menu.id} menu={menu} tool="documentos">
              <FileList files={files} onRemove={remove} />
            </StudyGroup>
          ))}
        </>
      )}
    </div>
  )
}

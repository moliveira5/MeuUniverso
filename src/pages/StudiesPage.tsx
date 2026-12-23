import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp, Pencil, Plus } from 'lucide-react'
import { useActions } from '../components/Layout'
import { Planet } from '../components/Planet'
import { SortableList } from '../components/SortableList'
import { useMenus } from '../state/menus'

export function StudiesPage() {
  const { menus, reorder } = useMenus()
  const { newMenu, editMenu } = useActions()
  const [error, setError] = useState('')

  async function move(ids: string[]) {
    setError('')
    try {
      await reorder(ids)
    } catch {
      setError('A nova ordem não foi salva. Verifique a conexão e tente de novo.')
    }
  }

  return (
    <div className="pagina estreita">
      <header className="pagina-topo">
        <div>
          <h1>Meus Estudos</h1>
          <p>{menus.length ? 'Arraste para mudar a ordem.' : 'Você ainda não criou nenhum estudo.'}</p>
        </div>
        <div className="acoes">
          <Link to="/importar" className="botao">
            <FileUp size={18} /> Importar plano
          </Link>
          <button type="button" className="botao principal" onClick={newMenu}>
            <Plus size={18} /> Novo estudo
          </button>
        </div>
      </header>
      {error && (
        <p className="erro" role="alert">
          {error}
        </p>
      )}
      <SortableList
        items={menus.map((menu) => ({ id: menu.id, label: menu.name, menu }))}
        onChange={(list) => void move(list.map((i) => i.id))}
      >
        {({ menu }) => (
          <>
            <Link to={`/m/${menu.id}`} className="linha-menu">
              <Planet icon={menu.icon} color={menu.color} size={36} />
              <span>{menu.name}</span>
            </Link>
            <button type="button" className="botao-icone" onClick={() => editMenu(menu)} aria-label={`Editar ${menu.name}`}>
              <Pencil size={18} />
            </button>
          </>
        )}
      </SortableList>
    </div>
  )
}

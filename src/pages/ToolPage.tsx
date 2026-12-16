import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { NoStudies } from '../components/NoStudies'
import { Planet } from '../components/Planet'
import { toolById } from '../lib/catalog'
import type { ToolId } from '../lib/types'
import { useMenus } from '../state/menus'

interface Props {
  tool: ToolId
  title: string
  description: string
}

/** Agrupa, por estudo, uma ferramenta cujo conteúdo ainda não foi construído. */
export function ToolPage({ tool, title, description }: Props) {
  const { menus } = useMenus()
  const { stage } = toolById(tool)!
  const studies = menus.filter((m) => m.tools.some((t) => t.id === tool && t.visible))

  return (
    <div className="pagina media">
      <header className="pagina-topo">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      {menus.length === 0 ? (
        <NoStudies what="Tudo o que você guarda aqui pertence a um estudo." />
      ) : (
        <>
          <p className="em-breve">
            Ainda não dá para adicionar conteúdo aqui: isso chega na {stage}. Os itens aparecerão agrupados pelos estudos
            abaixo.
          </p>
          {studies.length > 0 && (
            <div className="atalhos">
              {studies.map((menu) => (
                <Link key={menu.id} to={`/m/${menu.id}/${tool}`}>
                  <Planet icon={menu.icon} color={menu.color} size={36} />
                  <span>
                    <strong>{menu.name}</strong>
                  </span>
                  <ChevronRight className="seta" size={18} aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

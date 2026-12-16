import { useEffect, useRef, type CSSProperties } from 'react'
import { Link, Navigate, NavLink, useParams } from 'react-router-dom'
import { ChevronRight, SlidersHorizontal, Timer } from 'lucide-react'
import { useActions } from '../components/Layout'
import { StudyFiles } from '../components/StudyFiles'
import { StudyGoals } from '../components/StudyGoals'
import { StudyLinks } from '../components/StudyLinks'
import { StudyMaps } from '../components/StudyMaps'
import { StudyNotebooks } from '../components/StudyNotebooks'
import { StudySchedule } from '../components/StudySchedule'
import { Sphere } from '../components/Sphere'
import { colorOf, iconOf, toolById } from '../lib/catalog'
import type { ToolId } from '../lib/types'
import { useMenus } from '../state/menus'
import { useFiles, useGoals, useLinks, useMaps, useNotebooks } from '../state/studyData'

export function MenuPage() {
  const { menuId, toolId } = useParams()
  const { menus } = useMenus()
  const { editMenu } = useActions()
  const { items: goals } = useGoals()
  const { items: links } = useLinks()
  const { items: files } = useFiles()
  const { items: maps } = useMaps()
  const { items: notebooks } = useNotebooks()
  const tabs = useRef<HTMLElement>(null)

  // No celular as abas rolam na horizontal: mantém a aba atual à vista.
  useEffect(() => {
    tabs.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [menuId, toolId])

  const menu = menus.find((m) => m.id === menuId)
  if (!menu) return <Navigate to="/estudos" replace />

  const mine = (item: { menu_id: string }) => item.menu_id === menu.id
  /** Quanto já existe em cada ferramenta; sem conteúdo, vale a descrição padrão. */
  function contents(id: ToolId) {
    if (id === 'plano') {
      const list = goals.filter(mine)
      const done = list.filter((g) => g.done >= g.target).length
      return list.length && `${done} de ${list.length} ${list.length === 1 ? 'meta concluída' : 'metas concluídas'}`
    }
    const [word, list] =
      id === 'links' ? ['link', links] : id === 'documentos' ? ['arquivo', files] : id === 'mapas' ? ['mapa', maps] : id === 'cadernos' ? ['caderno', notebooks] : ['', []]
    const count = list.filter(mine).length
    return count && `${count} ${count === 1 ? word : `${word}s`}`
  }

  const tools = menu.tools.filter((t) => t.visible).map((t) => toolById(t.id)!)
  const Icon = iconOf(menu.icon)
  const current = tools.find((t) => t.id === toolId)
  if (toolId && !current) return <Navigate to={`/m/${menu.id}`} replace />

  return (
    <div className="pagina" style={{ '--cor': colorOf(menu.color) } as CSSProperties}>
      <header className="menu-topo">
        <Sphere color={menu.color} />
        <Icon className="cartao-icone" size={28} strokeWidth={1.6} aria-hidden="true" />
        <h1>{menu.name}</h1>
        <Link to={`/cronometro?estudo=${menu.id}`} className="botao" aria-label={`Cronometrar ${menu.name}`}>
          <Timer size={18} /> <span>Cronômetro</span>
        </Link>
        <button type="button" className="botao" onClick={() => editMenu(menu)} aria-label={`Personalizar ${menu.name}`}>
          <SlidersHorizontal size={18} /> <span>Personalizar</span>
        </button>
      </header>

      <nav className="abas" aria-label={`Ferramentas de ${menu.name}`} ref={tabs}>
        <NavLink to={`/m/${menu.id}`} end>
          Visão geral
        </NavLink>
        {tools.map((tool) => (
          <NavLink key={tool.id} to={`/m/${menu.id}/${tool.id}`}>
            {tool.label}
          </NavLink>
        ))}
      </nav>

      {current?.id === 'links' ? (
        <StudyLinks menuId={menu.id} />
      ) : current?.id === 'documentos' ? (
        <StudyFiles menuId={menu.id} />
      ) : current?.id === 'mapas' ? (
        <StudyMaps menuId={menu.id} />
      ) : current?.id === 'cadernos' ? (
        <StudyNotebooks menuId={menu.id} />
      ) : current?.id === 'plano' ? (
        <>
          <StudySchedule menuId={menu.id} />
          <StudyGoals menuId={menu.id} />
        </>
      ) : (
        <>
          {menu.description && <p className="objetivo">{menu.description}</p>}
          {tools.length ? (
            <div className="atalhos">
              {tools.map((tool) => (
                <Link key={tool.id} to={`/m/${menu.id}/${tool.id}`}>
                  <tool.icon size={24} strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <strong>{tool.label}</strong>
                    <small>{contents(tool.id) || tool.summary}</small>
                  </span>
                  <ChevronRight className="seta" size={18} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="dica">Todas as ferramentas estão ocultas. Use “Personalizar” para exibir.</p>
          )}
        </>
      )}
    </div>
  )
}

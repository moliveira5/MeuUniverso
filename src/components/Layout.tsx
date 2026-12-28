import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { CalendarDays, FileText, GraduationCap, House, Link2, Network, Newspaper, Plus, Search, Settings, Timer } from 'lucide-react'
import type { Menu } from '../lib/types'
import { useAuth } from '../state/auth'
import { useMenus } from '../state/menus'
import { MenuEditor } from './MenuEditor'
import { Planet } from './Planet'
import { TimerPill } from './TimerPill'
import { ThemeToggle } from './ThemeToggle'

interface Actions {
  newMenu(): void
  editMenu(menu: Menu): void
}

/** Páginas que reúnem o conteúdo de todos os estudos. */
const GROUPS = [
  { to: '/mapas', title: 'Meus Mapas Mentais', short: 'Mapas', icon: Network },
  { to: '/arquivos', title: 'Meus Arquivos', short: 'Arquivos', icon: FileText },
  { to: '/links', title: 'Meus Links', short: 'Links', icon: Link2 },
]

export const useActions = () => useOutletContext<Actions>()

export function Layout() {
  const { demo } = useAuth()
  const { menus, status, reload } = useMenus()
  // undefined = fechado, null = novo estudo
  const [editing, setEditing] = useState<Menu | null | undefined>(undefined)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)

  // Ctrl+K (ou Cmd+K) abre a busca de qualquer lugar.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        navigate('/busca')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  useEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [pathname])

  const actions: Actions = { newMenu: () => setEditing(null), editMenu: setEditing }

  return (
    <div className="app">
      <nav className="lateral" aria-label="Principal">
        <NavLink to="/" className="marca" title="MeuUniverso">
          <img src="./favicon.svg" alt="" width="32" height="32" />
          <span>MeuUniverso</span>
        </NavLink>
        <NavLink to="/" end title="Início">
          <House size={20} />
          <span>Início</span>
        </NavLink>
        <NavLink to="/calendario" title="Calendário">
          <CalendarDays size={20} />
          <span>Calendário</span>
        </NavLink>
        <NavLink to="/busca" title="Buscar (Ctrl+K)">
          <Search size={20} />
          <span>Buscar</span>
        </NavLink>
        <NavLink to="/noticias" title="Notícias">
          <Newspaper size={20} />
          <span>Notícias</span>
        </NavLink>
        <NavLink to="/cronometro" title="Cronômetro">
          <Timer size={20} />
          <span>Cronômetro</span>
        </NavLink>
        <div className="lateral-titulo">
          <NavLink to="/estudos" title="Meus Estudos">
            <GraduationCap size={20} />
            <span>Meus Estudos</span>
          </NavLink>
          <button type="button" className="botao-icone" onClick={actions.newMenu} aria-label="Novo estudo" title="Novo estudo">
            <Plus size={20} />
          </button>
        </div>
        <div className="lateral-menus">
          {menus.map((menu) => (
            <NavLink key={menu.id} to={`/m/${menu.id}`} title={menu.name}>
              <Planet icon={menu.icon} color={menu.color} size={26} />
              <span>{menu.name}</span>
            </NavLink>
          ))}
        </div>
        {GROUPS.map(({ to, title, icon: Icon }) => (
          <NavLink key={to} to={to} title={title}>
            <Icon size={20} />
            <span>{title}</span>
          </NavLink>
        ))}
        <NavLink to="/ajustes" title="Ajustes" className="empurra">
          <Settings size={20} />
          <span>Ajustes</span>
        </NavLink>
        <ThemeToggle />
      </nav>

      <header className="superior">
        <NavLink to="/" className="marca">
          <img src="./favicon.svg" alt="" width="28" height="28" />
          <span>MeuUniverso</span>
        </NavLink>
        <span>
          <TimerPill compact />
          <NavLink to="/noticias" className="botao-icone" aria-label="Notícias" title="Notícias">
            <Newspaper size={20} />
          </NavLink>
          <NavLink to="/busca" className="botao-icone" aria-label="Buscar" title="Buscar">
            <Search size={20} />
          </NavLink>
          <ThemeToggle compact />
          <NavLink to="/ajustes" className="botao-icone" aria-label="Ajustes" title="Ajustes">
            <Settings size={20} />
          </NavLink>
        </span>
      </header>

      <div className="pilula-fixa">
        <TimerPill />
      </div>

      <main ref={main}>
        {demo && (
          <p className="aviso">Modo demonstração: os dados ficam só neste navegador até o Supabase ser conectado.</p>
        )}
        {status === 'ready' && <Outlet context={actions} />}
        {status === 'loading' && <p className="estado">Carregando seus estudos…</p>}
        {status === 'error' && (
          <div className="estado">
            <p>Não foi possível carregar seus estudos. Verifique a conexão.</p>
            <button type="button" className="botao principal" onClick={reload}>
              Tentar de novo
            </button>
          </div>
        )}
      </main>

      <nav className="inferior" aria-label="Principal">
        <NavLink to="/" end>
          <House size={22} />
          Início
        </NavLink>
        <NavLink to="/calendario">
          <CalendarDays size={22} />
          Calendário
        </NavLink>
        <NavLink to="/estudos" aria-label="Meus Estudos">
          <GraduationCap size={22} />
          Estudos
        </NavLink>
        {GROUPS.map(({ to, title, short, icon: Icon }) => (
          <NavLink key={to} to={to} aria-label={title}>
            <Icon size={22} />
            {short}
          </NavLink>
        ))}
      </nav>

      {editing !== undefined && <MenuEditor menu={editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

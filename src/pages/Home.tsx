import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useActions } from '../components/Layout'
import { MenuCard } from '../components/MenuCard'
import { Orrery } from '../components/Orrery'
import { TodaySchedule } from '../components/TodaySchedule'
import { useAuth } from '../state/auth'
import { useMenus } from '../state/menus'
import { useGoals } from '../state/studyData'

function greeting() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 12) return 'Bom dia'
  return hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite'
}

export function Home() {
  const { name } = useAuth()
  const { menus } = useMenus()
  const { items: goals } = useGoals()
  const { newMenu } = useActions()

  function progress(menuId: string) {
    const mine = goals.filter((g) => g.menu_id === menuId)
    return mine.length ? mine.reduce((sum, g) => sum + g.done / g.target, 0) / mine.length : undefined
  }

  const first = name.split(' ')[0]
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="pagina">
      <header className="abertura">
        <Orrery menus={menus} />
        <h1>{first ? `${greeting()}, ${first}` : greeting()}</h1>
        <p>{today}</p>
      </header>

      {menus.length === 0 ? (
        <section className="vazio a-esquerda">
          <h2>Crie seu primeiro estudo</h2>
          <p>
            Cada estudo é um assunto, com suas metas, cadernos, mapas mentais, links e arquivos. Ele vira um
            planeta no seu universo.
          </p>
          <button type="button" className="botao principal" onClick={newMenu}>
            <Plus size={18} /> Criar estudo
          </button>
        </section>
      ) : (
        <>
          <TodaySchedule />
          <section aria-label="Seus estudos" className="grade">
            {menus.map((menu) => (
              <Link key={menu.id} to={`/m/${menu.id}`}>
                <MenuCard menu={menu} progress={progress(menu.id)} />
              </Link>
            ))}
          </section>
        </>
      )}
    </div>
  )
}

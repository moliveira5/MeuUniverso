import { colorOf } from '../lib/catalog'
import type { StudySession } from '../lib/types'
import { useMenus } from './menus'
import { useNotebooks } from './studyData'

/** Nome, cor e caderno de um horário, a partir do estudo a que ele pertence. */
export function useSessionInfo() {
  const { menus } = useMenus()
  const { items: notebooks } = useNotebooks()
  return (session: StudySession) => {
    const menu = menus.find((m) => m.id === session.menu_id)
    const notebook = notebooks.find((n) => n.id === session.notebook_id)
    const study = menu?.name ?? 'Geral'
    return {
      name: session.title || notebook?.title || menu?.name || 'Estudar',
      study,
      notebook,
      color: menu ? colorOf(menu.color) : 'var(--suave)',
    }
  }
}

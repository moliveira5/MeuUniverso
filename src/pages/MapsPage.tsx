import { useState } from 'react'
import { Network, Plus } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { MapList } from '../components/MapList'
import { NewMap } from '../components/NewMap'
import { NoStudies } from '../components/NoStudies'
import { StudyGroup } from '../components/StudyGroup'
import { useMenus } from '../state/menus'
import { useMaps } from '../state/studyData'

/** Todos os mapas mentais, de todos os estudos. */
export function MapsPage() {
  const { menus } = useMenus()
  const collection = useMaps()
  const { items: maps, status } = collection
  const [creating, setCreating] = useState(false)

  const add = (
    <button type="button" className="botao principal" onClick={() => setCreating(true)}>
      <Plus size={18} /> Novo mapa
    </button>
  )

  return (
    <div className="pagina media">
      <header className="pagina-topo">
        <div>
          <h1>Meus Mapas Mentais</h1>
          <p>Os mapas de todos os seus estudos.</p>
        </div>
        {menus.length > 0 && maps.length > 0 && add}
      </header>
      {menus.length === 0 ? (
        <NoStudies what="Os mapas ficam guardados dentro de um estudo." />
      ) : status !== 'ready' ? (
        <CollectionStatus of={collection} name="seus mapas" />
      ) : maps.length === 0 ? (
        <section className="vazio">
          <Network size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum mapa criado</h2>
          <p>Comece por um tema central e escolha a qual estudo o mapa pertence.</p>
          {add}
        </section>
      ) : (
        menus.map((menu) => {
          const mine = maps.filter((m) => m.menu_id === menu.id)
          return (
            mine.length > 0 && (
              <StudyGroup key={menu.id} menu={menu} tool="mapas">
                <MapList maps={mine} />
              </StudyGroup>
            )
          )
        })
      )}
      {creating && <NewMap onClose={() => setCreating(false)} />}
    </div>
  )
}

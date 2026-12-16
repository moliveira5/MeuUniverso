import { useState } from 'react'
import { Network, Plus } from 'lucide-react'
import { useMaps } from '../state/studyData'
import { CollectionStatus } from './CollectionStatus'
import { MapList } from './MapList'
import { NewMap } from './NewMap'

/** Aba "Mapas mentais" dentro de um estudo. */
export function StudyMaps({ menuId }: { menuId: string }) {
  const collection = useMaps()
  const [creating, setCreating] = useState(false)
  if (collection.status !== 'ready') return <CollectionStatus of={collection} name="seus mapas" />

  const maps = collection.items.filter((m) => m.menu_id === menuId)
  const add = (
    <button type="button" className="botao principal" onClick={() => setCreating(true)}>
      <Plus size={18} /> Novo mapa
    </button>
  )

  return (
    <>
      {maps.length ? (
        <>
          <div className="barra-acoes">{add}</div>
          <MapList maps={maps} />
        </>
      ) : (
        <section className="vazio">
          <Network size={40} strokeWidth={1.5} aria-hidden="true" />
          <h2>Nenhum mapa neste estudo</h2>
          <p>Comece por um tema central e abra os tópicos a partir dele.</p>
          {add}
        </section>
      )}
      {creating && <NewMap menuId={menuId} onClose={() => setCreating(false)} />}
    </>
  )
}

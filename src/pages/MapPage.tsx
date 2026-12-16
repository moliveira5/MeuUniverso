import { useEffect, useRef, useState } from 'react'
import type { MindElixirData } from 'mind-elixir'
import { ArrowLeft, Settings2 } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { MapCanvas } from '../components/MapCanvas'
import { MapDetails } from '../components/MapDetails'
import { SaveStatus } from '../components/SaveStatus'
import { WithDraft } from '../components/WithDraft'
import type { MindMap } from '../lib/types'
import { useMaps } from '../state/studyData'
import { useAutosave } from '../state/useAutosave'

export default function MapPage() {
  const { menuId, mapId } = useParams()
  const { open } = useMaps()
  const [map, setMap] = useState<MindMap | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  // Busca a versão mais recente: o mapa pode ter mudado em outro aparelho.
  useEffect(() => {
    let active = true
    setMap(undefined)
    setFailed(false)
    open(mapId!).then(
      (found) => active && setMap(found),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [mapId, attempt, open])

  if (failed) {
    return (
      <div className="estado">
        <p>Não foi possível abrir o mapa. Verifique a conexão.</p>
        <button type="button" className="botao principal" onClick={() => setAttempt((n) => n + 1)}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (map === undefined) return <p className="estado">Abrindo o mapa…</p>
  if (map === null) return <Navigate to={`/m/${menuId}/mapas`} replace />
  return (
    <WithDraft<MindElixirData> key={map.id} id={map.id} savedAt={map.updated_at}>
      {(recovered) => <MapEditor initial={map} recovered={recovered} />}
    </WithDraft>
  )
}

function MapEditor({ initial, recovered }: { initial: MindMap; recovered: MindElixirData | null }) {
  const { save, remove } = useMaps()
  const navigate = useNavigate()
  const [map, setMap] = useState(initial)
  const [details, setDetails] = useState(false)
  const current = useRef(map)

  async function store(change: Partial<MindMap>) {
    current.current = { ...current.current, ...change, updated_at: new Date().toISOString() }
    setMap(current.current)
    await save(current.current)
  }

  const autosave = useAutosave(
    initial.id,
    (data: MindElixirData) => store({ data, title: data.nodeData.topic.trim().slice(0, 200) || 'Mapa sem título' }),
    recovered,
  )

  return (
    <div className="mapa tela-cheia">
      <header className="mapa-topo">
        <Link to={`/m/${map.menu_id}/mapas`} className="botao-icone" aria-label="Voltar aos mapas do estudo" title="Voltar">
          <ArrowLeft size={20} />
        </Link>
        <h1>{map.title}</h1>
        <SaveStatus state={autosave.state} onRetry={() => void autosave.flush()} />
        <button
          type="button"
          className="botao-icone"
          onClick={() => setDetails(true)}
          aria-label="Opções do mapa"
          title="Opções do mapa"
        >
          <Settings2 size={20} />
        </button>
      </header>
      <MapCanvas initial={recovered ?? initial.data} onChange={autosave.change} />
      {details && (
        <MapDetails
          map={map}
          onMove={async (menu_id) => {
            await store({ menu_id })
            navigate(`/m/${menu_id}/mapas/${map.id}`, { replace: true })
          }}
          onDelete={async () => {
            // Nada pode ser gravado depois da exclusão, ou o mapa voltaria.
            await autosave.flush()
            await remove(map.id)
            autosave.discard()
            navigate(`/m/${map.menu_id}/mapas`, { replace: true })
          }}
          onClose={() => setDetails(false)}
        />
      )}
    </div>
  )
}

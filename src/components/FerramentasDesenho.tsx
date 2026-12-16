import type { ReactNode } from 'react'
import { Eraser, Hand, Pencil, type LucideIcon } from 'lucide-react'
import { CORES, ESPESSURAS } from '../lib/traco'
import type { EstadoDesenho } from '../state/useDesenho'

export function BotaoDesenho({ rotulo, icone: Icone, ativo, desligado, onClick, children }: {
  rotulo: string
  icone: LucideIcon
  ativo?: boolean
  desligado?: boolean
  onClick(): void
  children?: ReactNode
}) {
  return (
    <button type="button" title={rotulo} aria-label={rotulo} aria-pressed={ativo} disabled={desligado} onClick={onClick}>
      <Icone size={18} aria-hidden="true" />
      {children}
    </button>
  )
}

/** Caneta, borracha, cores, espessura e dedo. O que for de cada tela entra como filho. */
export function FerramentasDesenho({ d, children, fim, className }: { d: EstadoDesenho; children?: ReactNode; fim?: ReactNode; className?: string }) {
  return (
    <div className={className ? `desenho-barra ${className}` : 'desenho-barra'} role="toolbar" aria-label="Ferramentas de desenho">
      <div>
        <BotaoDesenho rotulo="Caneta" icone={Pencil} ativo={!d.apagador} onClick={() => d.setApagador(false)} />
        <BotaoDesenho rotulo="Borracha" icone={Eraser} ativo={d.apagador} onClick={() => d.setApagador(true)} />
      </div>
      <div role="group" aria-label="Cor">
        {Object.entries(CORES).map(([chave, { rotulo, valor }]) => (
          <button
            key={chave}
            type="button"
            className="desenho-cor"
            title={rotulo}
            aria-label={rotulo}
            aria-pressed={d.cor === chave}
            onClick={() => {
              d.setCor(chave)
              d.setApagador(false)
            }}
          >
            <i style={{ background: valor }} />
          </button>
        ))}
      </div>
      <div role="group" aria-label="Espessura">
        {ESPESSURAS.map(({ rotulo }, i) => (
          <button key={rotulo} type="button" title={rotulo} aria-label={`Espessura ${rotulo.toLowerCase()}`} aria-pressed={d.fino === i} onClick={() => d.setFino(i)}>
            <i className="desenho-ponto" style={{ width: 4 + i * 4, height: 4 + i * 4 }} />
          </button>
        ))}
      </div>
      <div>
        <BotaoDesenho rotulo="Desenhar com o dedo" icone={Hand} ativo={d.dedo} onClick={d.mudarDedo} />
        {children}
      </div>
      {fim && <div className="desenho-fim">{fim}</div>}
    </div>
  )
}

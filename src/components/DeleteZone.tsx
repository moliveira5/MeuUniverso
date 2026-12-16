import { useState } from 'react'

interface Props {
  action: string
  question: string
  keep: string
  busy: boolean
  onDelete(): void
}

/** Exclusão em dois passos: o primeiro clique só abre a confirmação. */
export function DeleteZone({ action, question, keep, busy, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="zona-excluir">
      {confirming ? (
        <>
          <p>{question} Não dá para desfazer.</p>
          <div className="acoes">
            <button type="button" className="botao perigo" onClick={onDelete} disabled={busy}>
              {action}
            </button>
            <button type="button" className="botao" onClick={() => setConfirming(false)} disabled={busy}>
              {keep}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="botao texto-perigo" onClick={() => setConfirming(true)}>
          {action}…
        </button>
      )}
    </div>
  )
}

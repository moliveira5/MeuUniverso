import { useState, type ReactNode } from 'react'
import { clearDraft, readDraft } from '../lib/drafts'

/** A gravação pode ter chegado ao banco sem a resposta voltar: aí as duas versões são a mesma. */
const SAME = 5000

interface Props<C> {
  id: string
  savedAt: string
  /** Recebe o que faltava gravar, se houver. */
  children(recovered: C | null): ReactNode
}

const when = (time: number) => new Date(time).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })

/**
 * Recupera o que não chegou a ser gravado neste aparelho. Se o item também mudou
 * em outro lugar depois disso, a pessoa escolhe com qual versão ficar.
 */
export function WithDraft<C>({ id, savedAt, children }: Props<C>) {
  const [draft] = useState(() => readDraft<C>(id))
  const ahead = draft ? Date.parse(savedAt) - draft.at : 0
  const [choice, setChoice] = useState<'ask' | 'draft' | 'saved'>(!draft || (ahead > 0 && ahead < SAME) ? 'saved' : ahead > 0 ? 'ask' : 'draft')

  if (choice !== 'ask') return children(choice === 'draft' ? draft!.change : null)
  return (
    <section className="vazio">
      <h2>Há duas versões</h2>
      <p>
        Uma mudança de {when(draft!.at)} ficou só neste aparelho. Depois disso, outra versão foi salva na sua conta em{' '}
        {when(Date.parse(savedAt))}. A versão que você não escolher será apagada.
      </p>
      <div className="acoes">
        <button type="button" className="botao" onClick={() => setChoice('draft')}>
          Usar a deste aparelho
        </button>
        <button
          type="button"
          className="botao"
          onClick={() => {
            clearDraft(id)
            setChoice('saved')
          }}
        >
          Usar a da conta
        </button>
      </div>
    </section>
  )
}

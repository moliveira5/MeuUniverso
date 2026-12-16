interface Props {
  state: 'saved' | 'saving' | 'error'
  onRetry(): void
}

export function SaveStatus({ state, onRetry }: Props) {
  return (
    <>
      <p role="status" className="salvamento">
        {state === 'saved' && 'Salvo'}
        {state === 'saving' && 'Salvando…'}
      </p>
      {state === 'error' && (
        <button type="button" className="botao texto-perigo" onClick={onRetry}>
          Não salvo. Tentar de novo
        </button>
      )}
    </>
  )
}

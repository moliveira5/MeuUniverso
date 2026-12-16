interface Props {
  error: string
  busy: boolean
  submit: string
  onCancel(): void
}

export function DialogFooter({ error, busy, submit, onCancel }: Props) {
  return (
    <footer className="dialogo-base">
      <p className="erro" role="alert">
        {error}
      </p>
      <button type="button" className="botao" onClick={onCancel} disabled={busy}>
        Cancelar
      </button>
      <button type="submit" className="botao principal" disabled={busy}>
        {submit}
      </button>
    </footer>
  )
}

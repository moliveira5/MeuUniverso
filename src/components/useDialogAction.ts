import { useState } from 'react'

const FAILURES = {
  save: 'Não foi possível salvar. Verifique a conexão e tente de novo.',
  remove: 'Não foi possível excluir. Verifique a conexão e tente de novo.',
}

/** Executa a ação de um diálogo, fecha ao terminar e mostra o erro se falhar. */
export function useDialogAction(onDone: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(kind: keyof typeof FAILURES, action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      onDone()
    } catch {
      setError(FAILURES[kind])
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}

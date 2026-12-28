/** Cópia local do que ainda não chegou ao banco, para sobreviver à falta de internet. */
export interface Draft<C> {
  change: C
  /** Quando a pessoa fez a mudança, em milissegundos. */
  at: number
}

const keyOf = (id: string) => `mu:rascunho:${id}`

export function readDraft<C>(id: string): Draft<C> | null {
  try {
    const draft = JSON.parse(localStorage.getItem(keyOf(id)) ?? 'null')
    return draft?.change && typeof draft.at === 'number' ? draft : null
  } catch {
    return null
  }
}

export function writeDraft<C>(id: string, draft: Draft<C>) {
  try {
    localStorage.setItem(keyOf(id), JSON.stringify(draft))
  } catch {
    // Sem espaço no navegador: a gravação no banco continua valendo.
  }
}

export const clearDraft = (id: string) => localStorage.removeItem(keyOf(id))

const TIMER = 'mu:cronometro'
const draftKeys = () => Object.keys(localStorage).filter((key) => key.startsWith('mu:rascunho:'))

/** Há algo que só existe neste aparelho? */
export const unsavedHere = () => draftKeys().length > 0 || localStorage.getItem(TIMER) !== null

/** Ao sair da conta: apaga textos e tempo guardados aqui. Preferências, como o tema, ficam. */
export function clearDevice() {
  for (const key of [...draftKeys(), TIMER]) localStorage.removeItem(key)
  for (const key of Object.keys(sessionStorage)) if (key.startsWith('mu:')) sessionStorage.removeItem(key)
}

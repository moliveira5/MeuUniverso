import { createClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from '../config'

/**
 * null = modo demonstração, com dados só neste navegador: sem os dados do projeto ou em "npm run demo".
 * PKCE devolve o login em "?code=", sem disputar o "#" usado pelas rotas.
 */
export const supabase =
  SUPABASE_URL && SUPABASE_PUBLIC_KEY && !__DEMO__
    ? createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, { auth: { flowType: 'pkce' } })
    : null

/** Erro devolvido pelo Google/Supabase na volta do login, lido antes de o roteador mexer na URL. */
export const loginError = (() => {
  const query = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.replace(/^#\/?/, ''))
  const message = query.get('error_description') ?? hash.get('error_description')
  if (message) history.replaceState(null, '', location.pathname)
  return message
})()

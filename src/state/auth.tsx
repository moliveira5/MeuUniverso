import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { clearDevice } from '../lib/drafts'
import { loginError, supabase } from '../lib/supabase'

type Status = 'loading' | 'signedOut' | 'denied' | 'error' | 'ready'

interface Auth {
  status: Status
  demo: boolean
  name: string
  email: string
  error: string | null
  signIn(): Promise<void>
  signOut(): Promise<void>
  retry(): void
}

const Context = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const demo = !supabase
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [access, setAccess] = useState<'checking' | 'allowed' | 'denied' | 'error'>('checking')
  const [error, setError] = useState<string | null>(loginError)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!supabase) return
    // Este retorno não pode chamar o Supabase: a checagem de acesso fica no efeito abaixo.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!supabase || !userId) return
    let active = true
    setAccess('checking')
    supabase.rpc('is_allowed').then(({ data, error }) => {
      if (!active) return
      if (error) {
        setError(error.message)
        setAccess('error')
      } else {
        setError(null)
        setAccess(data === true ? 'allowed' : 'denied')
      }
    })
    return () => {
      active = false
    }
  }, [userId, attempt])

  const signIn = useCallback(async () => {
    if (!supabase) return
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: location.origin + location.pathname,
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) setError(error.message)
  }, [])

  const signOut = useCallback(async () => {
    const result = await supabase?.auth.signOut({ scope: 'local' })
    if (result?.error) setError(result.error.message)
    else clearDevice()
  }, [])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  let status: Status
  if (demo) status = 'ready'
  else if (user === undefined) status = 'loading'
  else if (user === null) status = 'signedOut'
  else if (access === 'allowed') status = 'ready'
  else status = access === 'checking' ? 'loading' : access

  const name = String(user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? '')

  return (
    <Context.Provider value={{ status, demo, name, email: user?.email ?? '', error, signIn, signOut, retry }}>
      {children}
    </Context.Provider>
  )
}

export function useAuth() {
  const value = useContext(Context)
  if (!value) throw new Error('useAuth fora do AuthProvider')
  return value
}

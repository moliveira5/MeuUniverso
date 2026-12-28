import { ThemeToggle } from '../components/ThemeToggle'
import { SignOutButton } from '../components/SignOutButton'
import { useAuth } from '../state/auth'

/** Tudo o que aparece antes de entrar: login, acesso negado, erro e carregamento. */
export function Gate() {
  const { status, email, error, signIn, retry } = useAuth()

  return (
    <main className="entrada">
      <div className="entrada-tema">
        <ThemeToggle compact />
      </div>
      <img src="./favicon.svg" alt="" width="72" height="72" />
      <h1>MeuUniverso</h1>

      {status === 'loading' && <p>Verificando seu acesso…</p>}

      {status === 'signedOut' && (
        <>
          <p>Seus assuntos, anotações e horas de estudo em um só lugar.</p>
          <button type="button" className="botao principal" onClick={() => void signIn()}>
            Entrar com Google
          </button>
          {error && (
            <p className="erro" role="alert">
              O login não foi concluído: {error}
            </p>
          )}
        </>
      )}

      {status === 'denied' && (
        <>
          <p>
            A conta <strong>{email}</strong> não tem acesso a este app.
          </p>
          <SignOutButton label="Usar outra conta" className="botao principal" />
        </>
      )}

      {status === 'error' && (
        <>
          <p>Não foi possível verificar seu acesso.</p>
          <p className="erro" role="alert">
            {error}
          </p>
          <div className="acoes">
            <button type="button" className="botao principal" onClick={retry}>
              Tentar de novo
            </button>
            <SignOutButton />
          </div>
        </>
      )}
    </main>
  )
}

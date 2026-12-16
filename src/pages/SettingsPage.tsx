import { useAuth } from '../state/auth'
import { setPreference, useTheme, type Preference } from '../state/theme'

const THEMES: [Preference, string][] = [
  ['auto', 'Automático'],
  ['claro', 'Claro'],
  ['escuro', 'Escuro'],
]

export function SettingsPage() {
  const { demo, name, email, error, signOut } = useAuth()
  const { preference } = useTheme()

  return (
    <div className="pagina estreita">
      <header className="pagina-topo">
        <h1>Ajustes</h1>
      </header>

      <fieldset className="bloco">
        <legend>Tema</legend>
        <div className="segmentos">
          {THEMES.map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="tema" checked={preference === value} onChange={() => setPreference(value)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <p className="dica">“Automático” acompanha o tema do aparelho.</p>
      </fieldset>

      <section className="bloco">
        <h2>Conta</h2>
        {demo ? (
          <p>O login com Google fica disponível depois que o Supabase for conectado.</p>
        ) : (
          <>
            <p>
              {name && <strong>{name}</strong>}
              {name && <br />}
              {email}
            </p>
            <button type="button" className="botao" onClick={() => void signOut()}>
              Sair
            </button>
            {error && (
              <p className="erro" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}

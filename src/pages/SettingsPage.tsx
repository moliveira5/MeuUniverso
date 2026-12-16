import { useState } from 'react'
import { Download } from 'lucide-react'
import { backupJson, backupMarkdown, backupName, download, readAll } from '../lib/backup'
import { InvitesPanel } from '../components/InvitesPanel'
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
  const [exporting, setExporting] = useState<'json' | 'md' | null>(null)
  const [exportMessage, setExportMessage] = useState('')

  async function exportData(kind: 'json' | 'md') {
    setExporting(kind)
    setExportMessage('')
    try {
      const dump = await readAll()
      if (kind === 'json') download(backupName('json'), backupJson(dump), 'application/json')
      else download(backupName('md'), backupMarkdown(dump), 'text/markdown')
      setExportMessage('Cópia gerada. Procure o arquivo na pasta de downloads.')
    } catch {
      setExportMessage('Não foi possível gerar a cópia. Verifique a conexão e tente de novo.')
    } finally {
      setExporting(null)
    }
  }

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
        <h2>Cópia dos seus dados</h2>
        <p>
          Baixe tudo o que está no app: estudos, metas, links, cadernos, mapas mentais, desenhos, calendário e tempo
          estudado. Os arquivos em si já estão no seu Google Drive.
        </p>
        <div className="acoes">
          <button type="button" className="botao principal" onClick={() => void exportData('json')} disabled={exporting !== null}>
            <Download size={18} /> {exporting === 'json' ? 'Gerando…' : 'Cópia completa (.json)'}
          </button>
          <button type="button" className="botao" onClick={() => void exportData('md')} disabled={exporting !== null}>
            <Download size={18} /> {exporting === 'md' ? 'Gerando…' : 'Para leitura (.md)'}
          </button>
        </div>
        <p className="dica">
          A cópia completa guarda tudo, inclusive os desenhos, e serve de reserva. A de leitura é um texto simples, sem
          os desenhos. Guarde os arquivos num lugar seguro: eles não têm senha.
        </p>
        {exportMessage && (
          <p role="status" className="dica">
            {exportMessage}
          </p>
        )}
      </section>

      <InvitesPanel />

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

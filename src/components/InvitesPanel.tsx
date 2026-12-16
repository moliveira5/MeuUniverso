import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Copy, Trash2, UserPlus } from 'lucide-react'
import { cleanEmail, inviteMessage, inviteUser, isAdmin, listInvites, revokeUser, validEmail, type Invite } from '../lib/invites'

const GOOGLE_USERS_URL = 'https://console.cloud.google.com/auth/audience'

/** Só aparece para administradores: autorizar e remover quem pode entrar no app. */
export function InvitesPanel() {
  const [admin, setAdmin] = useState(false)
  const [list, setList] = useState<Invite[] | null>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [copied, setCopied] = useState(false)

  const reload = useCallback(async () => {
    try {
      setList(await listInvites())
    } catch (error) {
      setMessage({ text: inviteMessage(error), error: true })
    }
  }, [])

  useEffect(() => {
    let active = true
    void isAdmin().then((ok) => {
      if (!active) return
      setAdmin(ok)
      if (ok) void reload()
    })
    return () => {
      active = false
    }
  }, [reload])

  if (!admin) return null

  async function invite(event: FormEvent) {
    event.preventDefault()
    const value = cleanEmail(email)
    if (!validEmail(value)) {
      setMessage({ text: 'Esse e-mail não parece válido. Confira e tente de novo.', error: true })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await inviteUser(value)
      setEmail('')
      await reload()
      setMessage({ text: `${value} já pode entrar. Falta incluir esse e-mail como usuário de teste no Google (veja abaixo).`, error: false })
    } catch (error) {
      setMessage({ text: inviteMessage(error), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function remove(target: string) {
    setMessage(null)
    try {
      await revokeUser(target)
      await reload()
      setMessage({ text: `${target} não tem mais acesso. Os dados dessa pessoa continuam guardados.`, error: false })
    } catch (error) {
      setMessage({ text: inviteMessage(error), error: true })
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setMessage({ text: 'Não foi possível copiar. Copie o endereço pela barra do navegador.', error: true })
    }
  }

  return (
    <section className="bloco">
      <h2>Convites</h2>
      <p>Quem está nesta lista pode entrar com o Google. Cada pessoa vê apenas os próprios estudos.</p>

      <form className="convite-form" onSubmit={(event) => void invite(event)}>
        <label className="campo">
          <span>E-mail do Google da pessoa</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="off"
            maxLength={254}
            placeholder="nome@gmail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button type="submit" className="botao principal" disabled={busy || !email.trim()}>
          <UserPlus size={18} /> {busy ? 'Autorizando…' : 'Autorizar'}
        </button>
      </form>

      {message && (
        <p role={message.error ? 'alert' : 'status'} className={message.error ? 'erro' : 'dica'}>
          {message.text}
        </p>
      )}

      {list && (
        <ul className="registros convites">
          {list.map((item) => (
            <InviteRow key={item.email} invite={item} onRemove={() => remove(item.email)} />
          ))}
        </ul>
      )}

      <div className="acoes">
        <button type="button" className="botao" onClick={() => void copyLink()}>
          <Copy size={18} /> {copied ? 'Endereço copiado' : 'Copiar endereço do app'}
        </button>
      </div>
      <p className="dica">
        Enquanto o app estiver em modo de teste no Google, cada pessoa também precisa estar na lista de usuários de teste:{' '}
        <a href={GOOGLE_USERS_URL} target="_blank" rel="noopener noreferrer">
          Google Cloud &gt; Público-alvo &gt; Usuários de teste &gt; Add users
        </a>
        . O Google não permite fazer isso pelo app.
      </p>
    </section>
  )
}

function InviteRow({ invite, onRemove }: { invite: Invite; onRemove(): Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <li>
      <span>
        <strong>{invite.email}</strong>
        <small>
          {invite.is_admin ? 'Administrador' : 'Convidado'} · desde {new Date(invite.created_at).toLocaleDateString('pt-BR')}
        </small>
      </span>
      {invite.is_admin ? null : confirming ? (
        <span className="acoes">
          <button type="button" className="botao perigo" onClick={() => void onRemove().finally(() => setConfirming(false))}>
            Remover acesso
          </button>
          <button type="button" className="botao" onClick={() => setConfirming(false)}>
            Manter
          </button>
        </span>
      ) : (
        <button type="button" className="botao-icone" onClick={() => setConfirming(true)} aria-label={`Remover o acesso de ${invite.email}`}>
          <Trash2 size={18} />
        </button>
      )}
    </li>
  )
}

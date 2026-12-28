import { useState } from 'react'
import { unsavedHere } from '../lib/drafts'
import { useAuth } from '../state/auth'

/** Sair apaga o que está só neste aparelho. Se houver algo ainda não gravado, avisa antes. */
export function SignOutButton({ label = 'Sair', className = 'botao' }: { label?: string; className?: string }) {
  const { signOut } = useAuth()
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => (unsavedHere() ? setAsking(true) : void signOut())}>
        {label}
      </button>
    )
  }
  return (
    <div role="alert">
      <p>
        Há mudanças ou tempo de cronômetro que ainda não foram gravados na sua conta. Se você sair agora, eles serão apagados
        deste aparelho. Para não perder, volte com internet ao caderno, ao mapa ou ao cronômetro e espere gravar.
      </p>
      <div className="acoes">
        <button type="button" className="botao" onClick={() => setAsking(false)}>
          Continuar aqui
        </button>
        <button type="button" className="botao texto-perigo" onClick={() => void signOut()}>
          Sair e apagar
        </button>
      </div>
    </div>
  )
}

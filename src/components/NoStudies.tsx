import { Plus } from 'lucide-react'
import { useActions } from './Layout'

export function NoStudies({ what }: { what: string }) {
  const { newMenu } = useActions()
  return (
    <section className="vazio">
      <h2>Crie um estudo primeiro</h2>
      <p>{what}</p>
      <button type="button" className="botao principal" onClick={newMenu}>
        <Plus size={18} /> Criar estudo
      </button>
    </section>
  )
}

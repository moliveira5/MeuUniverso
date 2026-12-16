import type { Collection } from '../state/collection'

/** Carregamento e erro de links, mapas e metas. */
export function CollectionStatus({ of, name }: { of: Collection<unknown>; name: string }) {
  if (of.status === 'loading') return <p className="estado">Carregando {name}…</p>
  return (
    <div className="estado">
      <p>Não foi possível carregar {name}. Verifique a conexão.</p>
      <button type="button" className="botao principal" onClick={of.reload}>
        Tentar de novo
      </button>
    </div>
  )
}

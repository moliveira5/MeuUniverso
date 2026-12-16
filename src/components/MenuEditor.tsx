import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { COLORS, ICONS, normalizeTools, toolById } from '../lib/catalog'
import type { Menu, MenuDraft } from '../lib/types'
import { useMenus } from '../state/menus'
import { useGoals, useLinks, useMaps, useNotebooks, usePages, useSessions } from '../state/studyData'
import { DeleteZone } from './DeleteZone'
import { Dialog } from './Dialog'
import { MenuCard } from './MenuCard'
import { SortableList } from './SortableList'

interface Props {
  menu: Menu | null
  onClose(): void
}

const COLOR_KEYS = Object.keys(COLORS)

export function MenuEditor({ menu, onClose }: Props) {
  const { menus, create, update, remove } = useMenus()
  const notebooks = useNotebooks()
  const pages = usePages()
  const collections = [
    { data: notebooks, one: 'caderno', many: 'cadernos' },
    { data: useMaps(), one: 'mapa', many: 'mapas' },
    { data: useLinks(), one: 'link', many: 'links' },
    { data: useGoals(), one: 'meta', many: 'metas' },
    { data: useSessions(), one: 'horário', many: 'horários' },
  ]
  const navigate = useNavigate()
  const [draft, setDraft] = useState<MenuDraft>(() =>
    menu
      ? { name: menu.name, description: menu.description, icon: menu.icon, color: menu.color, tools: menu.tools }
      : {
          name: '',
          description: '',
          icon: 'orbit',
          color: COLOR_KEYS[menus.length % COLOR_KEYS.length],
          tools: normalizeTools([]),
        },
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const set = (change: Partial<MenuDraft>) => setDraft((d) => ({ ...d, ...change }))

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch {
      setError(failure)
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const name = draft.name.trim()
    if (!name) {
      setError('Dê um nome ao estudo.')
      return
    }
    const clean = { ...draft, name, description: draft.description.trim() }
    void run(async () => {
      if (menu) {
        await update(menu.id, clean)
      } else {
        const created = await create(clean)
        navigate(`/m/${created.id}`)
      }
      onClose()
    }, 'Não foi possível salvar. Verifique a conexão e tente de novo.')
  }

  function erase() {
    if (!menu) return
    void run(async () => {
      await remove(menu.id)
      const gone = notebooks.items.filter((n) => n.menu_id === menu.id).map((n) => n.id)
      await pages.drop((p) => gone.includes(p.notebook_id))
      await Promise.all(collections.map((c) => c.data.drop((i) => i.menu_id === menu.id)))
      onClose()
      navigate('/estudos')
    }, 'Não foi possível excluir. Verifique a conexão e tente de novo.')
  }

  const contents = collections.flatMap(({ data, one, many }) => {
    const count = data.items.filter((i) => i.menu_id === menu?.id).length
    return count ? [`${count} ${count === 1 ? one : many}`] : []
  })
  const included = contents.length ? `, com ${new Intl.ListFormat('pt-BR').format(contents)}` : ''
  const tools = draft.tools.map((t) => ({ ...t, label: toolById(t.id)!.label }))

  return (
    <Dialog title={menu ? 'Editar estudo' : 'Novo estudo'} onClose={onClose}>
      <form className="dialogo-form" onSubmit={submit} noValidate>
        <div className="dialogo-corpo">
          <div className="previa" aria-hidden="true">
            <MenuCard menu={{ ...draft, name: draft.name.trim() || 'Novo estudo', description: '' }} />
          </div>

          <label className="campo">
            <span>Nome</span>
            <input
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={60}
              placeholder="Ex.: Inglês"
              data-foco={menu ? undefined : true}
              required
            />
          </label>

          <label className="campo">
            <span>Objetivo (opcional)</span>
            <textarea
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
              maxLength={500}
              rows={2}
              placeholder="O que você quer alcançar com este assunto?"
            />
          </label>

          <fieldset>
            <legend>Cor</legend>
            <div className="cores">
              {Object.entries(COLORS).map(([key, { label, value }]) => (
                <label key={key} title={label} style={{ background: value }}>
                  <input
                    type="radio"
                    name="cor"
                    checked={draft.color === key}
                    onChange={() => set({ color: key })}
                    aria-label={label}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Ícone</legend>
            <div className="icones">
              {Object.entries(ICONS).map(([key, { label, icon: Icon }]) => (
                <label key={key} title={label}>
                  <input
                    type="radio"
                    name="icone"
                    checked={draft.icon === key}
                    onChange={() => set({ icon: key })}
                    aria-label={label}
                  />
                  <Icon size={20} aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Ferramentas</legend>
            <p className="dica">Arraste para mudar a ordem. Desligar só esconde, nada é apagado.</p>
            <SortableList
              items={tools}
              onChange={(list) => set({ tools: list.map(({ id, visible }) => ({ id, visible })) })}
            >
              {(item) => (
                <label className="chave">
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={item.visible}
                    onChange={(e) =>
                      set({
                        tools: draft.tools.map((t) => (t.id === item.id ? { ...t, visible: e.target.checked } : t)),
                      })
                    }
                  />
                </label>
              )}
            </SortableList>
          </fieldset>

          {menu && (
            <DeleteZone
              action="Excluir estudo"
              question={`Excluir “${menu.name}” definitivamente${included}?`}
              keep="Manter estudo"
              busy={busy}
              onDelete={erase}
            />
          )}
        </div>

        <footer className="dialogo-base">
          <p className="erro" role="alert">
            {error}
          </p>
          <button type="button" className="botao" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="botao principal" disabled={busy}>
            {menu ? 'Salvar' : 'Criar estudo'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}

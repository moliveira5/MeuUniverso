import { useMenus } from '../state/menus'

interface Props {
  value: string
  onChange(id: string): void
  /** Texto da opção vazia, quando o estudo não é obrigatório. */
  none?: string
}

export function StudySelect({ value, onChange, none }: Props) {
  const { menus } = useMenus()
  return (
    <label className="campo">
      <span>Estudo</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {none && <option value="">{none}</option>}
        {menus.map((menu) => (
          <option key={menu.id} value={menu.id}>
            {menu.name}
          </option>
        ))}
      </select>
    </label>
  )
}

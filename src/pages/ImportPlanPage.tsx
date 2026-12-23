import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, FileUp } from 'lucide-react'
import { COLORS, normalizeTools } from '../lib/catalog'
import { today } from '../lib/date'
import { MAX_CHARS, parsePlan, type PlanResult } from '../lib/planImport'
import { plain } from '../lib/search'
import type { Goal } from '../lib/types'
import { useMenus } from '../state/menus'
import { useGoals } from '../state/studyData'

const COLOR_KEYS = Object.keys(COLORS)

const EXAMPLE = `# Plano de estudos 2026

## Direito Civil
Foco em contratos e responsabilidade.

### Contratos (até 15/03)
- [x] Formação
- [ ] Efeitos
- [ ] Extinção

### Responsabilidade Civil — 30/04
- Conceito
- Culpa

## Inglês
### Aulas
- [x] Aula 1
- [ ] Aula 2
- [ ] Aula 3 (20 de maio)`

interface Source {
  text: string
  fallbackName: string
}

interface EditableGoal {
  key: string
  include: boolean
  title: string
  unit: string
  target: number
  done: number
  due: string
}

interface EditableStudy {
  key: string
  include: boolean
  name: string
  description: string
  icon: string
  goals: EditableGoal[]
}

const toEditable = (result: PlanResult): EditableStudy[] =>
  result.studies.map((s) => ({
    key: s.key,
    include: true,
    name: s.name,
    description: s.description,
    icon: s.icon,
    goals: s.goals.map((g) => ({ ...g, include: true, due: g.due ?? '' })),
  }))

export function ImportPlanPage() {
  const { menus, create } = useMenus()
  const goals = useGoals()

  const [source, setSource] = useState<Source | null>(null)
  const [pasted, setPasted] = useState('')
  const [level, setLevel] = useState<number | undefined>(undefined)
  const [plan, setPlan] = useState<EditableStudy[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<{ studies: number; goals: number; onlyId: string | null } | null>(null)

  const parsed = useMemo(
    () => (source ? parsePlan(source.text, { today: today(), fallbackName: source.fallbackName, studyLevel: level }) : null),
    [source, level],
  )

  // A prévia é refeita quando o arquivo ou o nível dos títulos mudam; edições anteriores não valem mais.
  const [seen, setSeen] = useState<PlanResult | null>(null)
  if (parsed !== seen) {
    setSeen(parsed)
    setPlan(parsed ? toEditable(parsed) : [])
  }

  function load(text: string, fallbackName: string) {
    setError('')
    setReport(null)
    if (text.length > MAX_CHARS) return setError('O arquivo é grande demais (o limite é 1 MB de texto).')
    if (text.includes('\u0000')) return setError('Isso não parece um arquivo de texto. Escolha um arquivo .md.')
    if (!text.trim()) return setError('O arquivo está vazio.')
    setLevel(undefined)
    setSource({ text, fallbackName })
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_CHARS) return setError('O arquivo é grande demais (o limite é 1 MB).')
    try {
      load(await file.text(), file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Meu plano')
    } catch {
      setError('Não foi possível ler o arquivo. Tente de novo.')
    }
  }

  const studyEdit = (key: string, change: Partial<EditableStudy>) =>
    setPlan((list) => list.map((s) => (s.key === key ? { ...s, ...change } : s)))
  const goalEdit = (studyKey: string, key: string, change: Partial<EditableGoal>) =>
    setPlan((list) =>
      list.map((s) => (s.key === studyKey ? { ...s, goals: s.goals.map((g) => (g.key === key ? { ...g, ...change } : g)) } : s)),
    )

  const existingMenu = (name: string) => menus.find((m) => plain(m.name) === plain(name.trim()))
  const alreadyThere = (menuId: string | undefined, title: string) =>
    !!menuId && goals.items.some((g) => g.menu_id === menuId && plain(g.title) === plain(title.trim()))

  const chosen = plan
    .filter((s) => s.include && s.name.trim())
    .map((s) => {
      const menu = existingMenu(s.name)
      return { study: s, menu, goals: s.goals.filter((g) => g.include && g.title.trim() && !alreadyThere(menu?.id, g.title)) }
    })
  const newStudies = chosen.filter((c) => !c.menu).length
  const newGoals = chosen.reduce((sum, c) => sum + c.goals.length, 0)

  async function run() {
    setBusy(true)
    setError('')
    let madeStudies = 0
    try {
      const toSave: Goal[] = []
      let color = menus.length
      let onlyId: string | null = null
      for (const { study, menu, goals: picked } of chosen) {
        let menuId = menu?.id
        if (!menuId) {
          const created = await create({
            name: study.name.trim().slice(0, 60),
            description: study.description,
            icon: study.icon,
            color: COLOR_KEYS[color++ % COLOR_KEYS.length],
            tools: normalizeTools([]),
          })
          menuId = created.id
          madeStudies++
        }
        onlyId = chosen.length === 1 ? menuId : null
        for (const g of picked) {
          toSave.push({
            id: crypto.randomUUID(),
            menu_id: menuId,
            title: g.title.trim().slice(0, 120),
            unit: g.unit,
            target: g.target,
            done: g.done,
            due: g.due || null,
            created_at: new Date().toISOString(),
          })
        }
      }
      if (toSave.length) await goals.save(...toSave)
      setReport({ studies: madeStudies, goals: toSave.length, onlyId })
      setSource(null)
      setPasted('')
    } catch {
      setError(
        madeStudies
          ? `Criei ${madeStudies} ${madeStudies === 1 ? 'estudo' : 'estudos'}, mas não consegui salvar todas as metas. Importe o arquivo de novo: o que já existe é reaproveitado e nada fica duplicado.`
          : 'Não foi possível criar. Verifique a conexão e tente de novo.',
      )
    } finally {
      setBusy(false)
    }
  }

  if (report) {
    return (
      <div className="pagina estreita">
        <header className="pagina-topo">
          <h1>Plano importado</h1>
        </header>
        <section className="vazio a-esquerda">
          <Check size={32} />
          <h2>Pronto</h2>
          <p>
            {report.studies ? `Criei ${report.studies} ${report.studies === 1 ? 'estudo' : 'estudos'} e ` : 'Adicionei '}
            {report.goals} {report.goals === 1 ? 'meta' : 'metas'}.
          </p>
          <div className="acoes">
            <Link className="botao principal" to={report.onlyId ? `/m/${report.onlyId}/plano` : '/estudos'}>
              {report.onlyId ? 'Ver as metas' : 'Ver meus estudos'}
            </Link>
            <button type="button" className="botao" onClick={() => setReport(null)}>
              Importar outro arquivo
            </button>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <h1>Importar plano</h1>
          <p>Leia um arquivo Markdown (.md) e transforme em estudos e metas. Você confere tudo antes de criar.</p>
        </div>
      </header>

      {error && (
        <p className="erro" role="alert">
          {error}
        </p>
      )}

      {!source && (
        <>
          <section className="bloco">
            <h2>Escolha o arquivo</h2>
            <label className="botao principal importar-arquivo">
              <FileUp size={18} /> Escolher arquivo .md
              <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={(e) => void onFile(e)} />
            </label>
            <p className="dica">O arquivo é lido aqui no navegador e não vai para nenhum servidor até você confirmar.</p>
          </section>

          <section className="bloco">
            <h2>Ou cole o texto</h2>
            <label className="campo importar-colar">
              <span>Texto em Markdown</span>
              <textarea rows={8} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="## Matéria&#10;- [ ] Tópico 1&#10;- [ ] Tópico 2" />
            </label>
            <button type="button" className="botao" disabled={!pasted.trim()} onClick={() => load(pasted, 'Meu plano')}>
              Ler o texto
            </button>
          </section>

          <section className="bloco">
            <h2>Como o app lê o arquivo</h2>
            <ul className="importar-regras">
              <li>
                <strong>Títulos</strong> (<code>#</code>) viram estudos. Títulos mais fundos viram metas.
              </li>
              <li>
                <strong>Listas</strong> viram os itens de cada meta. <code>- [x]</code> conta como feito.
              </li>
              <li>
                <strong>Tabelas</strong>: cada linha conta como um item.
              </li>
              <li>
                <strong>Datas</strong> como <code>15/03</code>, <code>15/03/2026</code>, <code>2026-03-15</code> ou <code>15 de março</code> viram o prazo.
              </li>
              <li>Se o arquivo não tiver títulos, tudo entra em um estudo só.</li>
            </ul>
            <details className="importar-exemplo">
              <summary>Ver um exemplo</summary>
              <pre>{EXAMPLE}</pre>
            </details>
          </section>
        </>
      )}

      {source && parsed && (
        <>
          {parsed.notes.map((note) => (
            <p key={note} className="dica" role="status">
              {note}
            </p>
          ))}

          {parsed.levels.length > 1 && (
            <label className="campo importar-nivel">
              <span>Os estudos são os títulos de nível</span>
              <select value={parsed.studyLevel ?? ''} onChange={(e) => setLevel(Number(e.target.value))}>
                {parsed.levels.map(({ level: l, count }) => (
                  <option key={l} value={l}>
                    {'#'.repeat(l)} ({count} {count === 1 ? 'título' : 'títulos'})
                  </option>
                ))}
              </select>
            </label>
          )}

          {plan.length > 0 && (
            <ul className="importar-estudos">
              {plan.map((study) => {
                const menu = existingMenu(study.name)
                return (
                  <li key={study.key} className={study.include ? '' : 'desligado'}>
                    <div className="importar-linha">
                      <input
                        type="checkbox"
                        checked={study.include}
                        onChange={(e) => studyEdit(study.key, { include: e.target.checked })}
                        aria-label={`Incluir o estudo ${study.name}`}
                      />
                      <input
                        className="importar-nome"
                        value={study.name}
                        maxLength={60}
                        onChange={(e) => studyEdit(study.key, { name: e.target.value })}
                        aria-label="Nome do estudo"
                      />
                    </div>
                    {menu && <p className="dica importar-aviso">Já existe um estudo com esse nome. As metas novas entram nele.</p>}
                    {study.goals.length > 0 && (
                      <ul className="importar-metas">
                        {study.goals.map((goal) => {
                          const duplicate = alreadyThere(menu?.id, goal.title)
                          return (
                            <li key={goal.key} className={goal.include && !duplicate ? '' : 'desligado'}>
                              <input
                                type="checkbox"
                                checked={goal.include && !duplicate}
                                disabled={duplicate || !study.include}
                                onChange={(e) => goalEdit(study.key, goal.key, { include: e.target.checked })}
                                aria-label={`Incluir a meta ${goal.title}`}
                              />
                              <input
                                className="importar-titulo"
                                value={goal.title}
                                maxLength={120}
                                disabled={duplicate}
                                onChange={(e) => goalEdit(study.key, goal.key, { title: e.target.value })}
                                aria-label="Título da meta"
                              />
                              <span className="dica importar-conta">
                                {duplicate ? 'já existe' : `${goal.done}/${goal.target}${goal.unit ? ` ${goal.unit}` : ''}`}
                              </span>
                              <input
                                type="date"
                                className="importar-prazo"
                                value={goal.due}
                                disabled={duplicate}
                                onChange={(e) => goalEdit(study.key, goal.key, { due: e.target.value })}
                                aria-label={`Prazo de ${goal.title}`}
                              />
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          <footer className="importar-rodape">
            <p>
              {newStudies || newGoals
                ? `Vai criar ${newStudies} ${newStudies === 1 ? 'estudo' : 'estudos'} e ${newGoals} ${newGoals === 1 ? 'meta' : 'metas'}.`
                : 'Nada novo para criar.'}
            </p>
            <div className="acoes">
              <button type="button" className="botao principal" disabled={busy || (!newStudies && !newGoals)} onClick={() => void run()}>
                {busy ? 'Criando…' : 'Criar no app'}
              </button>
              <button type="button" className="botao" disabled={busy} onClick={() => setSource(null)}>
                Escolher outro arquivo
              </button>
            </div>
          </footer>
        </>
      )}
    </div>
  )
}

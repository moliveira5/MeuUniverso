import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, FileUp } from 'lucide-react'
import { COLORS, normalizeTools } from '../lib/catalog'
import { AgendaForm, type AgendaSettings } from '../components/AgendaForm'
import { DateField } from '../components/DateField'
import { buildAgenda, FULL_DAY, type AgendaItem } from '../lib/agenda'
import { addDays, duration, fromDay, shortDate, today, toMinutes, toTime } from '../lib/date'
import { MAX_CHARS, parsePlan, type PlanResult } from '../lib/planImport'
import { plain } from '../lib/search'
import { progressOf, splitTopic, withDay, withIds } from '../lib/topics'
import type { Goal, GoalTopic, StudySession } from '../lib/types'
import { TopicList } from '../components/TopicList'
import { useMenus } from '../state/menus'
import { useGoals, useSessions } from '../state/studyData'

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
  topics: GoalTopic[]
}

interface EditableStudy {
  key: string
  include: boolean
  name: string
  description: string
  icon: string
  goals: EditableGoal[]
}

/** Põe os tópicos numa meta que só tinha a contagem, sem perder o que já foi avançado. */
function fillTopics(goal: Goal, topics: GoalTopic[]): Goal {
  let missing = goal.done - topics.filter((t) => t.done).length
  return { ...goal, ...progressOf(topics.map((t) => (!t.done && missing-- > 0 ? { ...t, done: true } : t))) }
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
  const sessions = useSessions()

  const [source, setSource] = useState<Source | null>(null)
  const [pasted, setPasted] = useState('')
  const [level, setLevel] = useState<number | undefined>(undefined)
  const [plan, setPlan] = useState<EditableStudy[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<{ studies: number; goals: number; filled: number; sessions: string[]; onlyId: string | null } | null>(null)
  const [agenda, setAgenda] = useState<AgendaSettings>(() => ({
    on: false,
    calendar: true,
    start: addDays(today(), 1),
    weekdays: [1, 2, 3, 4, 5],
    perDay: 60,
    perTopic: 60,
    at: '19:00',
  }))
  /** Datas escolhidas à mão, por "meta:posição do tópico"; vazio volta ao automático. */
  const [pins, setPins] = useState<Record<string, string>>({})

  const parsed = useMemo(
    () => (source ? parsePlan(source.text, { today: today(), fallbackName: source.fallbackName, studyLevel: level }) : null),
    [source, level],
  )

  // A prévia é refeita quando o arquivo ou o nível dos títulos mudam; edições anteriores não valem mais.
  const [seen, setSeen] = useState<PlanResult | null>(null)
  if (parsed !== seen) {
    setSeen(parsed)
    setPins({})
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
  const existingGoal = (menuId: string | undefined, title: string) =>
    menuId ? goals.items.find((g) => g.menu_id === menuId && plain(g.title) === plain(title.trim())) : undefined

  /**
   * nova: será criada; completar: existe, mas sem a lista de tópicos;
   * planejar: existe com tópicos sem data; repetida: não há o que fazer.
   */
  function modeOf(known: Goal | undefined, goal: EditableGoal) {
    if (!known) return 'nova'
    if (!known.topics.length) return goal.topics.length ? 'completar' : 'repetida'
    return known.topics.some((t) => t.day) || known.topics.every((t) => t.done) ? 'repetida' : 'planejar'
  }

  const rows = plan.map((study) => {
    const menu = existingMenu(study.name)
    return {
      study,
      menu,
      goals: study.goals.map((goal) => {
        const known = existingGoal(menu?.id, goal.title)
        const mode = modeOf(known, goal)
        const base =
          known && mode === 'completar'
            ? fillTopics(known, goal.topics).topics
            : known && mode === 'planejar'
              ? known.topics.map((t) => ({ ...t, day: goal.topics.find((g) => g.text === t.text && g.group === t.group)?.day }))
              : goal.topics
        const pinned = base.map((t, i) => (t.done ? t : withDay(t, pins[`${goal.key}:${i}`] ?? t.day ?? '')))
        const include = study.include && goal.include && !!study.name.trim() && !!goal.title.trim() && mode !== 'repetida'
        // Um título sem lista ("Prova final") entra na agenda como um item só, no prazo dele.
        const single = mode === 'nova' && !pinned.length && goal.target === 1 && goal.done === 0
        return { goal, known, mode, pinned, include, single }
      }),
    }
  })

  const items: AgendaItem[] = rows.flatMap((r) =>
    r.goals
      .filter((g) => g.include)
      .flatMap((g) => [
        ...g.pinned.flatMap((t, i) => (t.done ? [] : [{ key: `${g.goal.key}:${i}`, pin: t.day ?? '' }])),
        ...(g.single ? [{ key: `${g.goal.key}:unica`, pin: g.goal.due }] : []),
      ]),
  )
  const at = /^\d{2}:\d{2}$/.test(agenda.at) ? toMinutes(agenda.at) : null
  const planned = agenda.on
    ? buildAgenda(items, { start: agenda.start, weekdays: agenda.weekdays, perDay: agenda.perDay, perTopic: agenda.perTopic, at: at ?? 0 })
    : null

  const chosen = rows
    .filter((r) => r.study.include && r.study.name.trim())
    .map((r) => ({
      study: r.study,
      menu: r.menu,
      goals: r.goals
        .filter((g) => g.include)
        .map((g) => {
          const topics = planned
            ? g.pinned.map((t, i) => (t.done ? t : withDay(t, planned.dayOf.get(`${g.goal.key}:${i}`) ?? '')))
            : g.pinned
          const days = topics.flatMap((t) => (!t.done && t.day ? [t.day] : []))
          if (g.single && planned) days.push(planned.dayOf.get(`${g.goal.key}:unica`) ?? '')
          return { ...g, topics, due: planned ? days.reduce((x, y) => (y > x ? y : x), '') : '' }
        })
        .filter((g) => g.mode !== 'planejar' || g.topics.some((t) => t.day)),
    }))
  const count = (mode: string) => chosen.reduce((sum, c) => sum + c.goals.filter((g) => g.mode === mode).length, 0)
  const newStudies = chosen.filter((c) => !c.menu).length
  const newGoals = count('nova')
  const filledGoals = count('completar')
  const plannedGoals = count('planejar')
  const shown = new Map(chosen.flatMap((c) => c.goals.map((g) => [g.goal.key, g] as const)))

  const blocks = planned && agenda.calendar ? planned.blocks : []
  const clashes = blocks.filter((b) =>
    sessions.items.some((x) => x.day === b.day && toMinutes(x.starts) < b.to && toMinutes(x.ends) > b.from),
  ).length
  const problem = !planned
    ? ''
    : !agenda.weekdays.length
      ? 'Escolha pelo menos um dia de estudo.'
      : at === null
        ? 'Escolha o horário em que você começa a estudar.'
        : planned.tooLong
          ? 'Com esse ritmo, o plano passa de três anos. Aumente o tempo por dia ou escolha mais dias.'
          : planned.overflow && agenda.calendar
            ? `Em ${shortDate(fromDay(planned.overflow))}, o estudo passaria da meia-noite. Comece mais cedo, reduza o tempo ou mude uma das datas.`
            : ''
  const lastDay = planned?.blocks[planned.blocks.length - 1]?.day
  const summary = !planned
    ? ''
    : lastDay
      ? `${items.length} ${items.length === 1 ? 'tópico' : 'tópicos'} em ${new Set(planned.blocks.map((b) => b.day)).size} dias de estudo, de ${shortDate(fromDay(planned.blocks[0].day))} a ${shortDate(fromDay(lastDay))}.${
          clashes ? ` ${clashes} ${clashes === 1 ? 'horário coincide' : 'horários coincidem'} com o que já está no calendário.` : ''
        }${agenda.perTopic < agenda.perDay && agenda.perDay % agenda.perTopic ? ` Cada dia usa ${duration(agenda.perDay - (agenda.perDay % agenda.perTopic))}, para não dividir tópicos.` : ''}`
      : 'Não há tópicos pendentes para planejar.'
  const loading = goals.status !== 'ready' || sessions.status !== 'ready'
  const nothing = !newStudies && !newGoals && !filledGoals && !plannedGoals

  /** Os horários do calendário, um para cada tópico (ou parte dele, se for longo). */
  function toSessions(saved: Map<string, Goal>): StudySession[] {
    const series_id = blocks.length > 1 ? crypto.randomUUID() : null
    const created_at = new Date().toISOString()
    return blocks.map((b) => {
      const at = b.key.lastIndexOf(':')
      const g = shown.get(b.key.slice(0, at))!
      const goal = saved.get(g.goal.key)!
      const topic = goal.topics[Number(b.key.slice(at + 1))]
      const [lead, detail] = topic ? splitTopic(topic.text) : [g.goal.title, '']
      const title = topic?.group ? `${splitTopic(topic.group)[0]}: ${lead}` : lead
      return {
        id: crypto.randomUUID(),
        menu_id: goal.menu_id,
        goal_id: goal.id,
        topic_id: topic?.id ?? null,
        notebook_id: null,
        series_id,
        title: title.length > 120 ? `${title.slice(0, 119)}…` : title,
        note: topic ? [detail, `Meta: ${goal.title}`].filter(Boolean).join('\n').slice(0, 1000) : '',
        day: b.day,
        starts: toTime(b.from),
        ends: toTime(b.to === FULL_DAY ? b.to - 1 : b.to),
        done: false,
        created_at,
      }
    })
  }

  async function run() {
    setBusy(true)
    setError('')
    let madeStudies = 0
    try {
      const toSave: Goal[] = []
      const saved = new Map<string, Goal>()
      // Um instante diferente para cada meta mantém a ordem do arquivo.
      const start = Date.now()
      const stamp = () => new Date(start + toSave.length).toISOString()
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
        for (const { goal: g, known, topics, due } of picked) {
          const list = withIds(topics)
          const goal: Goal = known
            ? { ...known, ...progressOf(list), due: known.due ?? (due || null), created_at: stamp() }
            : {
                id: crypto.randomUUID(),
                menu_id: menuId,
                title: g.title.trim().slice(0, 120),
                unit: g.unit,
                target: g.target,
                done: g.done,
                due: g.due || due || null,
                topics: list,
                created_at: stamp(),
              }
          toSave.push(goal)
          saved.set(g.key, goal)
        }
      }
      // O calendário vem antes: se as metas falharem, ele é desfeito e dá para importar de novo sem repetir horários.
      const calendar = toSessions(saved)
      if (calendar.length) await sessions.save(...calendar)
      try {
        if (toSave.length) await goals.save(...toSave)
      } catch (failure) {
        if (calendar.length) await sessions.remove(...calendar.map((x) => x.id)).catch(() => {})
        throw failure
      }
      setReport({ studies: madeStudies, goals: newGoals, filled: filledGoals + plannedGoals, sessions: calendar.map((x) => x.id), onlyId })
      setSource(null)
      setPasted('')
    } catch {
      setError(
        madeStudies
          ? `Criei ${madeStudies} ${madeStudies === 1 ? 'estudo' : 'estudos'}, mas não consegui salvar as metas. Importe o arquivo de novo: o que já existe é reaproveitado e nada fica duplicado.`
          : 'Não foi possível criar. Verifique a conexão e tente de novo.',
      )
    } finally {
      setBusy(false)
    }
  }

  /** Desfaz só os horários criados agora; metas e datas dos tópicos ficam. */
  async function undoCalendar() {
    if (!report) return
    setBusy(true)
    setError('')
    try {
      await sessions.remove(...report.sessions)
      setReport({ ...report, sessions: [] })
    } catch {
      setError('Não foi possível tirar os horários. Verifique a conexão e tente de novo.')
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
          {error && (
            <p className="erro" role="alert">
              {error}
            </p>
          )}
          <p>
            {(report.studies > 0 || report.goals > 0) &&
              `${report.studies ? `Criei ${report.studies} ${report.studies === 1 ? 'estudo' : 'estudos'} e ` : 'Adicionei '}${report.goals} ${report.goals === 1 ? 'meta' : 'metas'}. `}
            {report.filled > 0 && `Atualizei ${report.filled} ${report.filled === 1 ? 'meta que já existia' : 'metas que já existiam'}. `}
            {report.sessions.length > 0 &&
              `Coloquei ${report.sessions.length} ${report.sessions.length === 1 ? 'horário' : 'horários'} no calendário.`}
          </p>
          <div className="acoes">
            <Link className="botao principal" to={report.onlyId ? `/m/${report.onlyId}/plano` : '/estudos'}>
              {report.onlyId ? 'Ver as metas' : 'Ver meus estudos'}
            </Link>
            {report.sessions.length > 0 && (
              <>
                <Link className="botao" to="/calendario">
                  Abrir o calendário
                </Link>
                <button type="button" className="botao" disabled={busy} onClick={() => void undoCalendar()}>
                  Tirar os horários do calendário
                </button>
              </>
            )}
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
                <strong>Listas</strong> viram os tópicos de cada meta, para marcar um a um. <code>- [x]</code> conta como feito.
              </li>
              <li>
                <strong>Tabelas</strong>: cada linha conta como um item.
              </li>
              <li>
                <strong>Datas</strong> como <code>15/03</code>, <code>15/03/2026</code>, <code>2026-03-15</code> ou <code>15 de março</code> viram o prazo da meta e a data do tópico.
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
            <AgendaForm value={agenda} onChange={(change) => setAgenda((v) => ({ ...v, ...change }))} summary={summary} problem={problem} />
          )}

          {plan.length > 0 && (
            <ul className="importar-estudos">
              {rows.map(({ study, menu, goals: list }) => {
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
                    {menu && <p className="dica importar-aviso">Já existe um estudo com esse nome. As metas novas entram nele, e as que estão sem tópicos são completadas.</p>}
                    {study.goals.length > 0 && (
                      <ul className="importar-metas">
                        {list.map(({ goal, known, mode, pinned }) => {
                          const duplicate = mode === 'repetida'
                          const result = shown.get(goal.key)
                          const topics = result?.topics ?? pinned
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
                                disabled={!!known}
                                onChange={(e) => goalEdit(study.key, goal.key, { title: e.target.value })}
                                aria-label="Título da meta"
                              />
                              <span className="dica importar-conta">
                                {duplicate ? 'já existe' : mode === 'completar' ? 'completar tópicos' : mode === 'planejar' ? 'já existe, sem datas' : `${goal.done}/${goal.target}${goal.unit ? ` ${goal.unit}` : ''}`}
                              </span>
                              <DateField
                                className="importar-prazo"
                                value={(known ? known.due : goal.due) || result?.due || ''}
                                disabled={!!known}
                                onChange={(due) => goalEdit(study.key, goal.key, { due })}
                                label={`Prazo de ${goal.title}`}
                              />
                              {topics.length > 0 && !duplicate && (
                                <details className="importar-topicos">
                                  <summary>Ver tópicos e datas ({topics.length})</summary>
                                  <TopicList
                                    topics={topics}
                                    onDay={(index, day) => setPins((map) => ({ ...map, [`${goal.key}:${index}`]: day }))}
                                  />
                                </details>
                              )}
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
                ? `Vai criar ${newStudies} ${newStudies === 1 ? 'estudo' : 'estudos'} e ${newGoals} ${newGoals === 1 ? 'meta' : 'metas'}. `
                : nothing && 'Nada novo para criar.'}
              {filledGoals > 0 && `Vai completar os tópicos de ${filledGoals} ${filledGoals === 1 ? 'meta que já existe' : 'metas que já existem'}. `}
              {plannedGoals > 0 && `Vai pôr datas em ${plannedGoals} ${plannedGoals === 1 ? 'meta que já existe' : 'metas que já existem'}. `}
              {blocks.length > 0 && !problem && `Vai colocar ${blocks.length} ${blocks.length === 1 ? 'horário' : 'horários'} no calendário.`}
            </p>
            <div className="acoes">
              <button type="button" className="botao principal" disabled={busy || loading || nothing || !!problem} onClick={() => void run()}>
                {busy ? 'Salvando…' : newStudies || newGoals || nothing ? 'Criar no app' : 'Atualizar metas'}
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

/**
 * Leitor flexível de planos de estudo em Markdown.
 *
 * Regras, sem formato fixo:
 * - títulos (#) viram estudos; títulos mais fundos e listas viram metas;
 * - "- [x]" conta como feito, qualquer outro item da lista conta como pendente;
 * - linhas de tabela contam como itens;
 * - datas (15/03, 15/03/2026, 2026-03-15, 15 de março) viram o prazo da meta.
 *
 * Não depende de nada do app: recebe texto e devolve uma proposta, que a pessoa confere antes de criar.
 */

export interface PlanGoal {
  key: string
  title: string
  unit: string
  target: number
  done: number
  /** AAAA-MM-DD */
  due: string | null
  /** O que estudar em cada item; vazio quando o título não tem lista. */
  topics: PlanTopic[]
}

export interface PlanTopic {
  text: string
  group: string
  done: boolean
  /** Data escrita no próprio item. */
  day?: string
}

export interface PlanStudy {
  key: string
  name: string
  description: string
  /** Chave de ícone do catálogo do app. */
  icon: string
  goals: PlanGoal[]
}

export interface PlanResult {
  studies: PlanStudy[]
  /** Avisos para a pessoa: o que foi ignorado ou cortado. */
  notes: string[]
  /** Níveis de título encontrados (1 = #, 2 = ##…) e quantos há de cada. */
  levels: { level: number; count: number }[]
  /** Nível de título usado como estudo; nulo quando o arquivo não tem títulos. */
  studyLevel: number | null
}

export interface PlanOptions {
  /** AAAA-MM-DD, para completar datas sem ano. */
  today: string
  /** Nome do estudo quando o arquivo não tem títulos. */
  fallbackName: string
  /** Força o nível de título que vira estudo. */
  studyLevel?: number
}

export const MAX_STUDIES = 40
export const MAX_GOALS = 300
export const MAX_CHARS = 1_000_000
/** Iguais aos de src/lib/topics.ts; repetidos porque este arquivo não depende do app. */
const MAX_TOPICS = 300
const MAX_TOPIC_TEXT = 300

// ---------- texto ----------

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Tira a marcação do Markdown e deixa só o texto. */
function clean(raw: string) {
  // Trechos entre crases são texto literal: `<tools>` não é uma tag para tirar.
  const codes: string[] = []
  return raw
    .replace(/`([^`]*)`/g, (_, code: string) => `\uE000${codes.push(code) - 1}\uE001`)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(])\*(\S[^*]*?)\*(?=$|[\s).,;:!?])/g, '$1$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/\uE000(\d+)\uE001/g, (_, i: string) => codes[Number(i)] ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Limpa o que sobra depois de tirar as datas: parênteses vazios, "até", "a", traços soltos. */
function tidy(text: string, hadDates: boolean) {
  let result = text.slice(0, 400)
  if (hadDates) {
    result = result.replace(/[(\[](?:\s|até|ate|prazo|entrega|vence|vencimento|limite|em|data|de|do|da|[-–—ae,;:])*[)\]]/gi, '')
    // Só quando havia datas: "Módulo A" não pode perder o "A".
    for (let i = 0; i < 2; i++) {
      result = result
        .replace(/\s+(?:a|à|e|até|ate|de|do|da|em|ao|prazo|entrega|vence|vencimento|limite)[\s:\-–—]*$/i, '')
        .replace(/[\s\-–—:;,|·]+$/, '')
    }
  }
  return result
    .replace(/^[\s\-–—:;,|·.]+|[\s\-–—:;,|·]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Título sem as datas, já arrumado. */
const titleOf = (text: string, today: string) => {
  const dates = findDates(text, today)
  return tidy(withoutDates(text, dates), dates.length > 0)
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

// ---------- datas ----------

const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const pad = (n: number) => String(n).padStart(2, '0')

function validDay(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1) return null
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return day <= last ? `${year}-${pad(month)}-${pad(day)}` : null
}

function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

/** Data sem ano: neste ano, ou no próximo se já passou há mais de um mês. */
function withYear(month: number, day: number, today: string) {
  const year = Number(today.slice(0, 4))
  const thisYear = validDay(year, month, day)
  if (!thisYear) return null
  return thisYear >= shiftDay(today, -30) ? thisYear : validDay(year + 1, month, day)
}

interface Found {
  day: string
  start: number
  end: number
}

/** Datas do texto e onde estão, para poder tirá-las do título. */
function findDates(text: string, today: string): Found[] {
  const found: Found[] = []
  const add = (day: string | null, start: number, length: number) => {
    const end = start + length
    if (day && !found.some((f) => start < f.end && end > f.start)) found.push({ day, start, end })
  }
  // Sem "lookbehind": navegadores mais antigos do iPad não o entendem e o app inteiro deixaria de abrir.
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(validDay(+m[1], +m[2], +m[3]), m.index, m[0].length)
  for (const m of text.matchAll(/\b(\d{1,2})\s+de\s+([A-Za-zÀ-ÿ]+)(?:\s+de\s+(\d{4}))?/gi)) {
    const month = MONTHS.indexOf(plain(m[2])) + 1
    if (!month) continue
    add(m[3] ? validDay(+m[3], month, +m[1]) : withYear(month, +m[1], today), m.index, m[0].length)
  }
  for (const m of text.matchAll(/(^|[^\d/])(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?![\d/])/g)) {
    const year = m[4].length === 2 ? 2000 + +m[4] : +m[4]
    add(validDay(year, +m[3], +m[2]), m.index + m[1].length, m[0].length - m[1].length)
  }
  const COUNT = /^\s*(?:de\s+)?(?:aulas?|cap[ií]tulos?|exerc[ií]cios?|quest[oõ]es|m[oó]dulos?|t[oó]picos?|itens|p[aá]ginas?|v[ií]deos?|li[cç][oõ]es|unidades?|temas?|livros?|simulados?)/i
  for (const m of text.matchAll(/(^|[^\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g)) {
    // "3/10 questões" é progresso, não data.
    if (COUNT.test(text.slice(m.index + m[0].length))) continue
    add(withYear(+m[3], +m[2], today), m.index + m[1].length, m[0].length - m[1].length)
  }
  return found.sort((a, b) => a.start - b.start)
}

const withoutDates = (text: string, dates: Found[]) => {
  let result = ''
  let at = 0
  for (const d of dates) {
    result += text.slice(at, d.start) + ' '
    at = d.end
  }
  return result + text.slice(at)
}

const latest = (days: string[]) => (days.length ? days.reduce((a, b) => (b > a ? b : a)) : null)

// ---------- leitura do Markdown ----------

type Node =
  | { type: 'heading'; level: number; text: string }
  | { type: 'item'; indent: number; text: string; checked: boolean | null }
  | { type: 'row'; text: string }
  | { type: 'text'; text: string }

const isSeparator = (line: string) => /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes('-')
const isRow = (line: string) => /^\s*\|.*\|\s*$/.test(line)

function tokenize(markdown: string): Node[] {
  const text = markdown
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  const lines = text.split('\n')
  const nodes: Node[] = []
  let fence: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const mark = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length) fence = null
      continue
    }
    if (mark) {
      fence = mark[1]
      continue
    }
    if (!line.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) continue

    const heading = line.match(/^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/)
    if (heading) {
      nodes.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      continue
    }

    const item = line.match(/^(\s*)(?:[-*+]|\d{1,3}[.)])\s+(?:\[([ xX])\]\s+)?(.*\S.*)$/)
    if (item) {
      nodes.push({
        type: 'item',
        indent: item[1].replace(/\t/g, '    ').length,
        text: item[3],
        checked: item[2] === undefined ? null : item[2] !== ' ',
      })
      continue
    }

    if (isRow(line)) {
      if (isSeparator(line)) continue
      let next = i + 1
      while (next < lines.length && !lines[next].trim()) next++
      if (next < lines.length && isRow(lines[next]) && isSeparator(lines[next])) continue // linha de cabeçalho
      const cells = line.split('|').map((c) => c.trim()).filter(Boolean)
      if (cells.length) nodes.push({ type: 'row', text: cells.join(' — ') })
      continue
    }

    nodes.push({ type: 'text', text: line.replace(/^\s*>\s?/, '') })
  }
  return nodes
}

interface Leaf {
  raw: string
  /** Item de cima, quando este é um subitem. */
  group: string
  done: boolean
}

interface Section {
  level: number
  raw: string
  leaves: Leaf[]
  texts: string[]
  /** Itens que só agrupam subitens: não contam como tópico, mas as datas deles valem. */
  parents: string[]
  children: Section[]
}

const newSection = (level: number, raw: string): Section => ({ level, raw, leaves: [], texts: [], parents: [], children: [] })

function buildTree(nodes: Node[]): Section {
  const root = newSection(0, '')
  const stack: Section[] = [root]
  // Itens de cima ainda abertos, para saber o assunto de cada subitem.
  let open: { indent: number; text: string; done: boolean }[] = []
  nodes.forEach((node, i) => {
    if (node.type === 'heading') {
      open = []
      while (stack[stack.length - 1].level >= node.level) stack.pop()
      const section = newSection(node.level, node.text)
      stack[stack.length - 1].children.push(section)
      stack.push(section)
      return
    }
    const top = stack[stack.length - 1]
    if (node.type === 'item') {
      // Item com subitens é só um agrupador: contam os subitens.
      open = open.filter((p) => p.indent < node.indent)
      const parent = open[open.length - 1]
      // Subitem sem caixinha segue a do item de cima.
      const done = node.checked ?? parent?.done ?? false
      const next = nodes[i + 1]
      if (next?.type === 'item' && next.indent > node.indent) {
        top.parents.push(node.text)
        open.push({ indent: node.indent, text: clean(node.text).replace(/\s*:$/, ''), done })
        return
      }
      if (clean(node.text)) top.leaves.push({ raw: node.text, group: open.map((p) => p.text).join(' › '), done })
    } else if (node.type === 'row') {
      top.leaves.push({ raw: node.text, group: '', done: false })
    } else {
      top.texts.push(node.text)
    }
  })
  return root
}

function headingLevels(section: Section, counts = new Map<number, number>()) {
  for (const child of section.children) {
    counts.set(child.level, (counts.get(child.level) ?? 0) + 1)
    headingLevels(child, counts)
  }
  return counts
}

// ---------- estudos e metas ----------

const UNIT = /^(?:as\s+|os\s+)?(aulas|cap[ií]tulos|m[oó]dulos|exerc[ií]cios|quest[oõ]es|simulados|livros|artigos|v[ií]deos|leituras|resumos|revis[oõ]es|unidades|temas|t[oó]picos)\b/i

const ICON_HINTS: [RegExp, string][] = [
  [/direito|juridic|penal|civil|constitu|trabalhista|tribut/, 'direito'],
  [/ingles|espanhol|frances|alemao|idioma|lingua|portugues|redacao|gramatica/, 'idiomas'],
  [/matematic|calculo|algebra|geometria|estatistic|raciocinio/, 'calculadora'],
  [/program|codigo|software|python|java|sql|algoritm|dados|computa/, 'codigo'],
  [/fisic/, 'atomo'],
  [/quimic/, 'quimica'],
  [/biolog|genetic|ecologia|zoolog|botanic/, 'microscopio'],
  [/medic|saude|anatom|enferm|farmac|fisiolog/, 'saude'],
  [/historia|filosofia|sociolog/, 'historia'],
  [/geograf|atualidades/, 'mundo'],
  [/econom|financ|contab|administra|marketing|negoci|gestao/, 'grafico'],
  [/arte|desenho|design/, 'arte'],
  [/music|violao|piano/, 'musica'],
]

/** Títulos de segundo nível que são partes de um mesmo estudo, não estudos diferentes. */
const PART_LIKE = /^(?:fase|etapa|parte|modulo|nivel|semana|mes|unidade|capitulo|semestre|bimestre|trimestre|sprint|bloco|ciclo|trilha|estagio|periodo)\b/

/** Prefixo que só diz "isto é um plano": "Plano de Estudos: Inglês" vira "Inglês". */
const PLAN_PREFIX = /^(?:plano|planejamento|cronograma|roteiro)(?:\s+(?:de|do|da))?(?:\s+estudos?)?\s*[:\-–—]\s*/i

/** Títulos que nomeiam o documento todo, não um estudo. */
const TITLE_LIKE = /plano|planejamento|cronograma|roteiro|estudos|metas|agenda|rotina|calendario|semestre|\b20\d\d\b/

const guessIcon = (name: string) => {
  const text = plain(name)
  return ICON_HINTS.find(([pattern]) => pattern.test(text))?.[1] ?? 'orbit'
}

function goalsOf(study: Section, today: string, studyName: string) {
  const goals: Omit<PlanGoal, 'key'>[] = []

  function add(trail: Section[], section: Section, milestone: boolean) {
    const rawTitles = trail.map((s) => clean(s.raw))
    const dates = [
      ...rawTitles.flatMap((t) => findDates(t, today).map((d) => d.day)),
      ...section.leaves.flatMap((l) => findDates(clean(l.raw), today).map((d) => d.day)),
      ...section.parents.flatMap((p) => findDates(clean(p), today).map((d) => d.day)),
      ...(milestone ? section.texts.flatMap((t) => findDates(clean(t), today).map((d) => d.day)) : []),
    ]
    const title = rawTitles
      // Nos títulos de cima basta o começo: "Fase 1: Nível A1 — Sobrevivência…" vira "Fase 1: Nível A1".
      .map((t, i) => titleOf(i < rawTitles.length - 1 ? t.split(/\s+[—–]\s+| - /)[0] : t, today))
      .filter(Boolean)
      .join(' › ')
    const last = trail[trail.length - 1]
    const unit = last ? (clean(last.raw).match(UNIT)?.[1].toLowerCase() ?? '') : ''
    if (milestone) {
      goals.push({ title: cut(title || studyName, 120), unit: '', target: 1, done: 0, due: latest(dates), topics: [] })
      return
    }
    const target = Math.min(section.leaves.length, 9999)
    const done = Math.min(section.leaves.filter((l) => l.done).length, target)
    const topics = section.leaves.map((l) => {
      const text = clean(l.raw)
      const day = latest(findDates(text, today).map((d) => d.day))
      return { text: cut(text, MAX_TOPIC_TEXT), group: cut(l.group, MAX_TOPIC_TEXT), done: l.done, ...(day ? { day } : {}) }
    })
    goals.push({ title: cut(title || 'Tópicos', 120), unit: unit || 'tópicos', target, done, due: latest(dates), topics })
  }

  function walk(trail: Section[], section: Section) {
    const isStudy = trail.length === 0
    if (section.leaves.length) add(isStudy ? [] : trail, section, false)
    else if (!isStudy && !section.children.length) add(trail, section, true)
    for (const child of section.children) walk([...(isStudy ? [] : trail), child], child)
  }
  walk([], study)
  return goals
}

/** Metas de mesmo título viram uma só: soma o que há e o que foi feito, e fica o prazo mais longo. */
function mergeGoals(goals: Omit<PlanGoal, 'key'>[]) {
  const merged = new Map<string, Omit<PlanGoal, 'key'>>()
  for (const g of goals) {
    const id = plain(g.title)
    const known = merged.get(id)
    if (!known) {
      merged.set(id, { ...g })
      continue
    }
    known.target = Math.min(known.target + g.target, 9999)
    known.done = Math.min(known.done + g.done, known.target)
    // Só vale a lista completa: com uma parte sem itens, a meta fica só com a contagem.
    known.topics = known.topics.length && g.topics.length ? [...known.topics, ...g.topics] : []
    known.due = latest([known.due, g.due].filter((d): d is string => !!d))
    if (!known.unit) known.unit = g.unit
  }
  return [...merged.values()]
}

export function parsePlan(markdown: string, { today, fallbackName, studyLevel }: PlanOptions): PlanResult {
  const notes: string[] = []
  const root = buildTree(tokenize(markdown))
  const counts = headingLevels(root)
  const levels = [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([level, count]) => ({ level, count }))

  let level: number | null = null
  if (levels.length) {
    const [first, second] = levels
    // Um título só no topo é o nome do documento ("Plano 2026") ou o único estudo ("Matemática").
    const top = root.children.find((c) => c.level === first.level)
    const isDocumentTitle = first.count === 1 && !!second && TITLE_LIKE.test(plain(clean(top?.raw ?? '')))
    // "Fase 1", "Módulo 2"…: são partes do mesmo estudo, que fica com o título do documento.
    const parts = top?.children.filter((c) => c.level === second?.level) ?? []
    const onlyParts = parts.length >= 2 && parts.filter((c) => PART_LIKE.test(plain(clean(c.raw)))).length * 2 >= parts.length
    const auto = first.count >= 2 || !second || !isDocumentTitle || onlyParts ? first.level : second.level
    level = studyLevel !== undefined && counts.has(studyLevel) ? studyLevel : auto
  }

  let sections: Section[] = []
  if (level === null) {
    if (root.leaves.length) sections = [{ ...root, level: 1, raw: fallbackName }]
  } else {
    let orphans = 0
    const collect = (section: Section) => {
      for (const child of section.children) {
        if (child.level === level) sections.push(child)
        else if (child.level < level!) {
          orphans += child.leaves.length
          collect(child)
        } else orphans += 1
      }
    }
    orphans += root.leaves.length
    collect(root)
    if (orphans) notes.push('Alguns itens ficaram fora de qualquer estudo e foram ignorados. Se faltou algo, mude o nível dos títulos acima.')
  }

  // Junta estudos de mesmo nome.
  const byName = new Map<string, { name: string; description: string; goals: Omit<PlanGoal, 'key'>[] }>()
  for (const section of sections) {
    const full = titleOf(clean(section.raw), today)
    const name = cut((full.replace(PLAN_PREFIX, '') || full).replace(/^\d{1,2}[.)]\s+/, ''), 60)
    if (!name) continue
    const id = plain(name)
    const goals = goalsOf(section, today, name)
    const description = cut(clean(section.texts.join(' ')), 500)
    const known = byName.get(id)
    if (known) {
      known.goals = mergeGoals([...known.goals, ...goals])
      if (!known.description) known.description = description
    } else byName.set(id, { name, description, goals: mergeGoals(goals) })
  }

  let studies = [...byName.values()]
  if (studies.length > MAX_STUDIES) {
    notes.push(`O arquivo tem ${studies.length} estudos. Só os ${MAX_STUDIES} primeiros foram mantidos.`)
    studies = studies.slice(0, MAX_STUDIES)
  }
  let tooLong = 0
  for (const s of studies) {
    for (const g of s.goals) {
      if (g.topics.length <= MAX_TOPICS) continue
      g.topics = []
      tooLong++
    }
  }
  if (tooLong) notes.push(`${tooLong} ${tooLong === 1 ? 'meta tem' : 'metas têm'} mais de ${MAX_TOPICS} itens e ${tooLong === 1 ? 'fica' : 'ficam'} só com a contagem, sem a lista de tópicos.`)
  let total = 0
  let cutGoals = 0
  const result: PlanStudy[] = studies.map((s, i) => {
    const room = Math.max(0, MAX_GOALS - total)
    const kept = s.goals.slice(0, room)
    cutGoals += s.goals.length - kept.length
    total += kept.length
    return {
      key: `s${i}`,
      name: s.name,
      description: s.description,
      icon: guessIcon(s.name),
      goals: kept.map((g, j) => ({ ...g, key: `s${i}g${j}` })),
    }
  })
  if (cutGoals) notes.push(`Há metas demais: ${cutGoals} ficaram de fora (o limite é ${MAX_GOALS} por importação).`)
  if (!result.length) notes.push('Não encontrei títulos nem listas neste arquivo.')

  return { studies: result, notes, levels, studyLevel: level }
}

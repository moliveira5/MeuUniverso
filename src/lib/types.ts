import type { JSONContent } from '@tiptap/react'
import type { MindElixirData } from 'mind-elixir'

export type ToolId = 'plano' | 'cadernos' | 'mapas' | 'links' | 'documentos'

export interface ToolSetting {
  id: ToolId
  visible: boolean
}

export interface Menu {
  id: string
  name: string
  description: string
  icon: string
  color: string
  position: number
  tools: ToolSetting[]
}

export type MenuDraft = Omit<Menu, 'id' | 'position'>

/** Tudo o que pertence a um estudo. */
export interface StudyItem {
  id: string
  menu_id: string
  created_at: string
}

export interface LinkItem extends StudyItem {
  url: string
  title: string
  note: string
}

/** Arquivo guardado no Google Drive de quem o enviou. */
export interface FileItem extends StudyItem {
  drive_id: string
  name: string
  mime: string
  size: number
  link: string
}

export interface MindMap extends StudyItem {
  /** Igual ao tópico central do mapa. */
  title: string
  data: MindElixirData
  updated_at: string
}

/** Um item a estudar dentro de uma meta. */
export interface GoalTopic {
  /** Liga o tópico aos seus horários; o app sempre preenche ao ler ou gravar. */
  id?: string
  text: string
  /** Assunto que reúne o tópico com outros; vazio quando não há. */
  group: string
  done: boolean
  /** Dia planejado (AAAA-MM-DD); ausente quando não há. */
  day?: string
}

export interface Goal extends StudyItem {
  title: string
  /** O que se conta: tópicos, capítulos, aulas… */
  unit: string
  target: number
  done: number
  /** AAAA-MM-DD */
  due: string | null
  /** Vazio nas metas que só contam uma quantidade. */
  topics: GoalTopic[]
}

export interface Notebook extends StudyItem {
  title: string
}

export interface NotePage {
  id: string
  notebook_id: string
  /** Vazio enquanto a pessoa não escreve um título. */
  title: string
  position: number
  /** Ausente nas listas: só vem ao abrir a página. */
  content?: JSONContent
  created_at: string
  updated_at: string
}

/** Tempo estudado, medido pelo cronômetro. */
export interface StudyLog extends StudyItem {
  /** AAAA-MM-DD do início */
  day: string
  seconds: number
  started_at: string
}

/** Horário de estudo no calendário. */
export interface StudySession {
  id: string
  /** Vazio = horário geral, sem estudo. */
  menu_id: string | null
  notebook_id: string | null
  /** Une os horários criados pela mesma repetição semanal. */
  series_id: string | null
  /** Meta e tópico que este horário estuda; vazios quando não há ligação. */
  goal_id: string | null
  topic_id: string | null
  /** Vazio = aparece com o nome do estudo. */
  title: string
  note: string
  /** AAAA-MM-DD */
  day: string
  /** HH:MM */
  starts: string
  ends: string
  done: boolean
  created_at: string
}

/** Uma notícia do resumo diário. */
export interface NewsItem {
  topic: string
  title: string
  summary: string
  source: string
  /** Só endereços https de sites que a pesquisa usou. */
  url: string | null
}

/** Resumo de notícias de um dia. */
export interface NewsDigest {
  id: string
  day: string
  items: NewsItem[]
  topics: string[]
  updated_at: string
}

/** Notícia que a pessoa escolheu guardar. */
export interface NewsSaved {
  id: string
  title: string
  summary: string
  source: string
  url: string | null
  topic: string
  day: string
  created_at: string
}

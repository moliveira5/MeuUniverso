import { supabase } from './supabase'
import type { NewsDigest, NewsItem } from './types'

/** Assuntos, resumos e a chamada que gera o resumo do dia. Na demonstração, tudo fica neste navegador. */

const SETTINGS_KEY = 'mu:demo:news_settings'
const DIGESTS_KEY = 'mu:demo:news_digests'
export const MAX_TOPICS = 20

const readLocal = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}

export async function loadTopics(): Promise<string[]> {
  if (!supabase) return readLocal<string[]>(SETTINGS_KEY, [])
  const { data, error } = await supabase.from('news_settings').select('topics').maybeSingle()
  if (error) throw error
  return (data?.topics as string[] | undefined) ?? []
}

export async function saveTopics(topics: string[]): Promise<void> {
  if (!supabase) return localStorage.setItem(SETTINGS_KEY, JSON.stringify(topics))
  const { error } = await supabase.from('news_settings').upsert({ topics, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  if (error) throw error
}

/** Os resumos mais recentes primeiro. */
export async function loadDigests(): Promise<NewsDigest[]> {
  if (!supabase) return readLocal<NewsDigest[]>(DIGESTS_KEY, []).sort((a, b) => b.day.localeCompare(a.day))
  const { data, error } = await supabase
    .from('news_digests')
    .select('id, day, items, topics, updated_at')
    .order('day', { ascending: false })
    .limit(14)
  if (error) throw error
  return data as NewsDigest[]
}

/** Mensagem pronta para mostrar quando a geração falha. */
export class NewsError extends Error {}

/** Pede o resumo do dia. `force` pede um novo mesmo que já exista um de hoje. */
export async function generateDigest(day: string, topics: string[], force: boolean): Promise<{ digest: NewsDigest; cached: boolean; warning: string }> {
  if (!supabase) return { digest: demoDigest(day, topics), cached: false, warning: '' }
  const { data, error } = await supabase.functions.invoke('noticias', { body: { day, force } })
  let message = ''
  if (error) {
    const response = (error as { context?: Response }).context
    const detail = response && (await response.json().catch(() => null))
    message = detail?.message ?? ''
    if (!message && (error as { name?: string }).name === 'FunctionsFetchError') {
      message = 'A função de notícias não respondeu. Ela já foi publicada no Supabase?'
    }
    throw new NewsError(message || 'Não foi possível gerar o resumo agora.')
  }
  if (!data?.digest) throw new NewsError('Não foi possível gerar o resumo agora.')
  return { digest: data.digest as NewsDigest, cached: data.cached === true, warning: typeof data.warning === 'string' ? data.warning : '' }
}

/** Resumo de exemplo: na demonstração não há pesquisa na internet. */
function demoDigest(day: string, topics: string[]): NewsDigest {
  const items: NewsItem[] = topics.flatMap((topic) => [
    {
      topic,
      title: `Exemplo: novidades sobre ${topic}`,
      summary: 'No modo demonstração não há pesquisa real. Com a conta conectada, aqui aparece um resumo de 2 a 3 frases de cada notícia.',
      source: 'Exemplo',
      url: null,
    },
    {
      topic,
      title: `Exemplo: o que se discute sobre ${topic} hoje`,
      summary: 'Cada assunto traz de 2 a 4 notícias recentes, com o nome do veículo e o link da matéria quando ele é confiável.',
      source: 'Exemplo',
      url: 'https://example.com/',
    },
  ])
  const digest: NewsDigest = { id: crypto.randomUUID(), day, items, topics, updated_at: new Date().toISOString() }
  const rest = readLocal<NewsDigest[]>(DIGESTS_KEY, []).filter((d) => d.day !== day)
  localStorage.setItem(DIGESTS_KEY, JSON.stringify([digest, ...rest].slice(0, 14)))
  return digest
}

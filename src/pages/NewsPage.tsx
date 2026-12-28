import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Bookmark, BookmarkCheck, ExternalLink, Newspaper, Plus, RefreshCw, Search, Tags, Trash2, X } from 'lucide-react'
import { CollectionStatus } from '../components/CollectionStatus'
import { fromDay, today } from '../lib/date'
import { generateDigest, loadDigests, loadTopics, MAX_TOPICS, saveTopics } from '../lib/news'
import type { NewsDigest, NewsItem, NewsSaved } from '../lib/types'
import { useNews } from '../state/studyData'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const dayLabel = (day: string) => fromDay(day).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const clock = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Cada notícia leva ao site de origem; o resumo foi escrito pelo Gemini e pode conter erros. */
function Headline({ title, url }: { title: string; url: string | null }) {
  // Só abre endereços https, mesmo que o banco traga outra coisa.
  if (!url || !/^https:\/\//i.test(url)) return <h3>{title}</h3>
  return (
    <h3>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {title} <ExternalLink size={14} aria-hidden="true" />
      </a>
    </h3>
  )
}

/** Resumo de notícias dos seus assuntos, gerado todo dia, com a opção de guardar as que interessam. */
export function NewsPage() {
  const saved = useNews()
  const [tab, setTab] = useState<'hoje' | 'salvas'>('hoje')
  const [topics, setTopics] = useState<string[] | null>(null)
  const [digests, setDigests] = useState<NewsDigest[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [attempt, setAttempt] = useState(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    setLoadFailed(false)
    Promise.all([loadTopics(), loadDigests()]).then(
      ([t, d]) => {
        if (!alive.current) return
        setTopics(t)
        setDigests(d)
        setEditing(t.length === 0)
      },
      () => alive.current && setLoadFailed(true),
    )
  }, [attempt])

  const generate = useCallback(
    async (list: string[], force: boolean) => {
      setBusy(true)
      setError('')
      setNotice('')
      try {
        const { digest, cached, warning } = await generateDigest(today(), list, force)
        if (!alive.current) return
        setDigests((all) => [digest, ...(all ?? []).filter((d) => d.day !== digest.day)])
        setChosen(digest.day)
        if (warning) setNotice(warning)
        else if (cached && force) setNotice('O resumo de hoje já está atualizado. Uma nova versão só pode ser pedida depois de 2 horas.')
      } catch (e) {
        if (alive.current) setError(e instanceof Error ? e.message : 'Não foi possível gerar o resumo agora.')
      } finally {
        if (alive.current) setBusy(false)
      }
    },
    [],
  )

  // Ao abrir no dia, gera o resumo uma vez, se ainda não existe. Se falhar, o botão tenta de novo.
  useEffect(() => {
    if (!topics?.length || !digests || busy || editing) return
    if (digests.some((d) => d.day === today() && d.topics.join('|') === topics.join('|'))) return
    const mark = `mu:noticias:${today()}:${topics.join('|')}`
    if (sessionStorage.getItem(mark)) return
    sessionStorage.setItem(mark, '1')
    void generate(topics, false)
  }, [topics, digests, busy, editing, generate])

  async function changeTopics(next: string[]) {
    const before = topics ?? []
    setTopics(next)
    setError('')
    try {
      await saveTopics(next)
    } catch {
      setTopics(before)
      setError('Não foi possível guardar os assuntos. Verifique a conexão.')
    }
  }

  function addTopic(event: FormEvent) {
    event.preventDefault()
    const name = draft.trim().replace(/\s+/g, ' ').slice(0, 60)
    if (!name || !topics) return
    setDraft('')
    if (topics.some((t) => plain(t) === plain(name)) || topics.length >= MAX_TOPICS) return
    void changeTopics([...topics, name])
  }

  const toggleSaved = (item: NewsItem, day: string) => {
    const existing = saved.items.find((s) => s.title === item.title && s.day === day)
    if (existing) return saved.remove(existing.id).catch(() => setError('Não foi possível remover da lista de salvas.'))
    const record: NewsSaved = {
      id: crypto.randomUUID(),
      title: item.title,
      summary: item.summary,
      source: item.source,
      url: item.url,
      topic: item.topic,
      day,
      created_at: new Date().toISOString(),
    }
    return saved.save(record).catch(() => setError('Não foi possível salvar a notícia.'))
  }

  const digest = digests?.find((d) => d.day === chosen) ?? digests?.[0]
  const isSaved = (item: NewsItem, day: string) => saved.items.some((s) => s.title === item.title && s.day === day)
  const term = plain(search.trim())
  const found = saved.items.filter((s) => plain(`${s.title} ${s.summary} ${s.source} ${s.topic}`).includes(term))

  return (
    <div className="pagina media noticias">
      <header className="pagina-topo">
        <div>
          <h1>Notícias</h1>
          <p>Um resumo diário dos assuntos que você acompanha.</p>
        </div>
        {tab === 'hoje' && topics && topics.length > 0 && (
          <button type="button" className="botao principal" onClick={() => generate(topics, true)} disabled={busy}>
            <RefreshCw size={18} className={busy ? 'girando' : undefined} /> {busy ? 'Pesquisando…' : 'Atualizar'}
          </button>
        )}
      </header>

      <div className="abas-noticias" role="tablist" aria-label="Notícias">
        <button type="button" role="tab" aria-selected={tab === 'hoje'} onClick={() => setTab('hoje')}>
          <Newspaper size={16} aria-hidden="true" /> Resumo
        </button>
        <button type="button" role="tab" aria-selected={tab === 'salvas'} onClick={() => setTab('salvas')}>
          <Bookmark size={16} aria-hidden="true" /> Salvas{saved.items.length > 0 && ` (${saved.items.length})`}
        </button>
      </div>

      {error && (
        <p className="erro" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="dica">{notice}</p>}

      {tab === 'hoje' &&
        (loadFailed ? (
          <div className="estado">
            <p>Não foi possível carregar as notícias. Verifique a conexão.</p>
            <button type="button" className="botao principal" onClick={() => setAttempt((n) => n + 1)}>
              Tentar de novo
            </button>
          </div>
        ) : !topics || !digests ? (
          <p className="estado">Carregando…</p>
        ) : (
          <>
            <section className="assuntos" aria-label="Assuntos de interesse">
              <div className="assuntos-topo">
                <h2>
                  <Tags size={16} aria-hidden="true" /> Seus assuntos
                </h2>
                {topics.length > 0 && (
                  <button type="button" className="botao-texto" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
                    {editing ? 'Fechar' : 'Editar'}
                  </button>
                )}
              </div>
              {topics.length > 0 && (
                <ul className="fichas">
                  {topics.map((topic) => (
                    <li key={topic}>
                      {topic}
                      {editing && (
                        <button type="button" onClick={() => changeTopics(topics.filter((t) => t !== topic))} aria-label={`Remover ${topic}`}>
                          <X size={14} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {editing && (
                <form className="assuntos-novo" onSubmit={addTopic}>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={60}
                    placeholder="Ex.: inteligência artificial, direito do trabalho…"
                    aria-label="Novo assunto"
                    disabled={topics.length >= MAX_TOPICS}
                  />
                  <button type="submit" className="botao" disabled={!draft.trim() || topics.length >= MAX_TOPICS}>
                    <Plus size={18} /> Adicionar
                  </button>
                </form>
              )}
              {editing && <p className="dica">Até {MAX_TOPICS} assuntos. Ao fechar a edição, o resumo de hoje é refeito com a nova lista.</p>}
            </section>

            {topics.length === 0 ? (
              <section className="vazio">
                <Newspaper size={40} strokeWidth={1.5} aria-hidden="true" />
                <h2>Escolha o que você quer acompanhar</h2>
                <p>Adicione assuntos acima e o app pesquisa as notícias mais recentes de cada um e escreve um resumo.</p>
              </section>
            ) : busy && !digest ? (
              <p className="estado" role="status">
                Pesquisando as notícias de hoje… isso pode levar cerca de um minuto.
              </p>
            ) : !digest ? (
              <section className="vazio">
                <Newspaper size={40} strokeWidth={1.5} aria-hidden="true" />
                <h2>Ainda não há resumo</h2>
                <p>Toque em Atualizar para pesquisar as notícias dos seus assuntos.</p>
              </section>
            ) : (
              <>
                <div className="noticias-dia">
                  {digests.length > 1 ? (
                    <select value={digest.day} onChange={(e) => setChosen(e.target.value)} aria-label="Dia do resumo">
                      {digests.map((d) => (
                        <option key={d.day} value={d.day}>
                          {dayLabel(d.day)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <strong>{dayLabel(digest.day)}</strong>
                  )}
                  <span>Atualizado às {clock(digest.updated_at)}</span>
                  {busy && <span role="status">Atualizando…</span>}
                </div>

                {digest.topics.map((topic) => {
                  const items = digest.items.filter((i) => i.topic === topic)
                  if (!items.length) return null
                  return (
                    <section key={topic} className="noticias-grupo">
                      <h2>{topic}</h2>
                      <ul>
                        {items.map((item) => {
                          const on = isSaved(item, digest.day)
                          return (
                            <li key={item.title}>
                              <div>
                                <Headline title={item.title} url={item.url} />
                                {item.summary && <p>{item.summary}</p>}
                                {item.source && <small>{item.source}</small>}
                              </div>
                              <button
                                type="button"
                                className="botao-icone"
                                aria-pressed={on}
                                aria-label={on ? 'Remover das salvas' : 'Salvar notícia'}
                                title={on ? 'Remover das salvas' : 'Salvar notícia'}
                                onClick={() => toggleSaved(item, digest.day)}
                              >
                                {on ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  )
                })}
                <p className="dica">
                  Notícias do Google Notícias, com resumos escritos pelo Gemini a partir das manchetes: podem ser imprecisos. Abra a matéria para confirmar.
                </p>
              </>
            )}
          </>
        ))}

      {tab === 'salvas' &&
        (saved.status !== 'ready' ? (
          <CollectionStatus of={saved} name="suas notícias salvas" />
        ) : saved.items.length === 0 ? (
          <section className="vazio">
            <Bookmark size={40} strokeWidth={1.5} aria-hidden="true" />
            <h2>Nenhuma notícia salva</h2>
            <p>Toque no marcador de uma notícia do resumo para guardá-la aqui.</p>
          </section>
        ) : (
          <>
            <label className="busca">
              <Search size={18} aria-hidden="true" />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nas notícias salvas" aria-label="Buscar nas notícias salvas" />
            </label>
            <section className="noticias-grupo">
              <ul>
                {found.map((item) => (
                  <li key={item.id}>
                    <div>
                      <Headline title={item.title} url={item.url} />
                      {item.summary && <p>{item.summary}</p>}
                      <small>
                        {[item.source, item.topic, fromDay(item.day).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label="Remover das salvas"
                      title="Remover das salvas"
                      onClick={() => saved.remove(item.id).catch(() => setError('Não foi possível remover.'))}
                    >
                      <Trash2 size={20} />
                    </button>
                  </li>
                ))}
              </ul>
              {found.length === 0 && <p className="estado">Nada encontrado.</p>}
            </section>
          </>
        ))}
    </div>
  )
}

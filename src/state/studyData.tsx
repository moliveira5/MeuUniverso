import type { ReactNode } from 'react'
import { filesRepo, goalsRepo, linksRepo, logsRepo, mapsRepo, notebooksRepo, pagesRepo, newsSavedRepo, sessionsRepo } from '../lib/repo'
import type { FileItem, Goal, LinkItem, StudyLog, MindMap, NewsSaved, Notebook, NotePage, StudySession } from '../lib/types'
import { createCollection } from './collection'

const isDone = (goal: Goal) => Number(goal.done >= goal.target)

const [LinksProvider, useLinks] = createCollection<LinkItem>(
  linksRepo,
  (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
)
const [LogsProvider, useLogs] = createCollection<StudyLog>(logsRepo, (a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
const [FilesProvider, useFiles] = createCollection<FileItem>(
  filesRepo,
  (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
)
const [MapsProvider, useMaps] = createCollection<MindMap>(
  mapsRepo,
  (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at),
)
/** Pendentes primeiro, pelo prazo mais próximo; concluídas no fim. */
const [GoalsProvider, useGoals] = createCollection<Goal>(
  goalsRepo,
  (a, b) =>
    isDone(a) - isDone(b) ||
    (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
    Date.parse(a.created_at) - Date.parse(b.created_at) ||
    // Metas importadas juntas: "Módulo 2" antes de "Módulo 10".
    a.title.localeCompare(b.title, 'pt-BR', { numeric: true }),
)

const [NotebooksProvider, useNotebooks] = createCollection<Notebook>(notebooksRepo, (a, b) =>
  a.title.localeCompare(b.title, 'pt-BR', { numeric: true }),
)
const [PagesProvider, usePages] = createCollection<NotePage>(pagesRepo, (a, b) => a.position - b.position)

/** Notícias guardadas: da pessoa, sem estudo. */
const [NewsProvider, useNews] = createCollection<NewsSaved>(newsSavedRepo, (a, b) => b.created_at.localeCompare(a.created_at))

/** Calendário: um só para todo o universo. */
const [SessionsProvider, useSessions] = createCollection<StudySession>(
  sessionsRepo,
  (a, b) => a.day.localeCompare(b.day) || a.starts.localeCompare(b.starts) || a.ends.localeCompare(b.ends),
)

export { useFiles, useGoals, useLinks, useLogs, useMaps, useNews, useNotebooks, usePages, useSessions }

export function StudyDataProvider({ children }: { children: ReactNode }) {
  return (
    <LinksProvider>
      <FilesProvider>
      <LogsProvider>
      <MapsProvider>
        <GoalsProvider>
          <NotebooksProvider>
            <PagesProvider>
              <SessionsProvider>
                <NewsProvider>{children}</NewsProvider>
              </SessionsProvider>
            </PagesProvider>
          </NotebooksProvider>
        </GoalsProvider>
      </MapsProvider>
      </LogsProvider>
      </FilesProvider>
    </LinksProvider>
  )
}

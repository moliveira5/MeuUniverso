import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ImportPlanPage } from './pages/ImportPlanPage'
import { CalendarPage } from './pages/CalendarPage'
import { FilesPage } from './pages/FilesPage'
import { Gate } from './pages/Gate'
import { Home } from './pages/Home'
import { LinksPage } from './pages/LinksPage'
import { MapsPage } from './pages/MapsPage'
import { MenuPage } from './pages/MenuPage'
import { NewsPage } from './pages/NewsPage'
import { SearchPage } from './pages/SearchPage'
import { TimerPage } from './pages/TimerPage'
import { SettingsPage } from './pages/SettingsPage'
import { StudiesPage } from './pages/StudiesPage'
import { useAuth } from './state/auth'
import { StudyDataProvider } from './state/studyData'
import { TimerProvider } from './state/timer'
import { MenusProvider } from './state/menus'

// Os editores são pesados: só são baixados quando um mapa ou caderno é aberto.
const MapPage = lazy(() => import('./pages/MapPage'))
const NotebookPage = lazy(() => import('./pages/NotebookPage'))

export function App() {
  const { status } = useAuth()
  if (status !== 'ready') return <Gate />

  return (
    <MenusProvider>
      <StudyDataProvider>
        <TimerProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="calendario" element={<CalendarPage />} />
            <Route path="estudos" element={<StudiesPage />} />
            <Route path="importar" element={<ImportPlanPage />} />
            <Route path="mapas" element={<MapsPage />} />
            <Route
              path="m/:menuId/mapas/:mapId"
              element={
                <Suspense fallback={<p className="estado">Abrindo o mapa…</p>}>
                  <MapPage />
                </Suspense>
              }
            />
            <Route path="arquivos" element={<FilesPage />} />
            <Route
              path="m/:menuId/cadernos/:notebookId/:pageId?"
              element={
                <Suspense fallback={<p className="estado">Abrindo o caderno…</p>}>
                  <NotebookPage />
                </Suspense>
              }
            />
            <Route path="links" element={<LinksPage />} />
            <Route path="m/:menuId/:toolId?" element={<MenuPage />} />
            <Route path="noticias" element={<NewsPage />} />
            <Route path="busca" element={<SearchPage />} />
            <Route path="cronometro" element={<TimerPage />} />
            <Route path="ajustes" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </TimerProvider>
      </StudyDataProvider>
    </MenusProvider>
  )
}

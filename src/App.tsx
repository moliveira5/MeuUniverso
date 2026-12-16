import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { CalendarPage } from './pages/CalendarPage'
import { Gate } from './pages/Gate'
import { Home } from './pages/Home'
import { LinksPage } from './pages/LinksPage'
import { MapsPage } from './pages/MapsPage'
import { MenuPage } from './pages/MenuPage'
import { SettingsPage } from './pages/SettingsPage'
import { StudiesPage } from './pages/StudiesPage'
import { ToolPage } from './pages/ToolPage'
import { useAuth } from './state/auth'
import { StudyDataProvider } from './state/studyData'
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
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="calendario" element={<CalendarPage />} />
            <Route path="estudos" element={<StudiesPage />} />
            <Route path="mapas" element={<MapsPage />} />
            <Route
              path="m/:menuId/mapas/:mapId"
              element={
                <Suspense fallback={<p className="estado">Abrindo o mapa…</p>}>
                  <MapPage />
                </Suspense>
              }
            />
            <Route
              path="arquivos"
              element={<ToolPage tool="documentos" title="Meus Arquivos" description="Os arquivos de todos os seus estudos." />}
            />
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
            <Route path="ajustes" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </StudyDataProvider>
    </MenusProvider>
  )
}

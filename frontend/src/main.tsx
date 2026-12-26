import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import LiveView from './components/LiveView.tsx'
import PublicDocs from './documentation/components/PublicDocs.tsx'
import { isDocsViewPath, isLiveViewPath } from './utils/basePath.ts'
import { installInterfaceTheme } from './lib/interfaceTheme.ts'
import { DEMO } from './demo/mode.ts'
import { DemoLayer } from './demo/DemoLayer.tsx'
import { seedDemo } from './demo/seed.ts'

// Before the first render, so the chrome never flashes the wrong theme.
installInterfaceTheme()

// Before the first render too: the pages read their canvases as they mount.
if (DEMO) seedDemo()

const Physical = lazy(() => import('./physical/Physical'))
const isPhysical = import.meta.env.VITE_STANDALONE === 'true' && new URLSearchParams(location.search).has('physical')
const isLiveView = isLiveViewPath(window.location.pathname)
const isDocsView = isDocsViewPath(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isLiveView ? <LiveView /> : isDocsView ? <PublicDocs /> : isPhysical ? <Suspense fallback={null}><Physical /></Suspense> : <App />}
    {DEMO && <DemoLayer />}
  </StrictMode>,
)

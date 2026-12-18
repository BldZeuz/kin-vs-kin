import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Loaded separately so the TV never downloads the questions file.
const BoardApp = lazy(() => import('./board/BoardApp.jsx'))
const HostApp = lazy(() => import('./host/HostApp.jsx'))
const Screen = window.location.pathname.startsWith('/board') ? BoardApp : HostApp

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={null}><Screen /></Suspense>
  </StrictMode>,
)

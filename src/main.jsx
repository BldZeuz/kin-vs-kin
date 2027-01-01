import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Loaded separately so the TV never downloads the questions file.
const BoardApp = lazy(() => import('./board/BoardApp.jsx'))
const HostApp = lazy(() => import('./host/HostApp.jsx'))
const BuzzApp = lazy(() => import('./buzz/BuzzApp.jsx'))
const BingoApp = lazy(() => import('./bingo/BingoApp.jsx'))
const WorldApp = lazy(() => import('./world/WorldApp.jsx'))
const StatsApp = lazy(() => import('./stats/StatsApp.jsx'))
const at = (path) => window.location.pathname.startsWith(path)
const Screen = at('/board') ? BoardApp : at('/buzz') ? BuzzApp : at('/bingo') ? BingoApp : at('/statistics') ? StatsApp : at('/welcome') ? WorldApp : HostApp

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={null}><Screen /></Suspense>
  </StrictMode>,
)

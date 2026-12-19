import { useEffect, useRef, useState } from 'react'
import { play, unlockAudio } from '../audio/sfx.js'
import { useStageScale } from '../components/hooks.js'
import { useBoardSync } from '../sync/useBoardSync.js'
import { gameById, SITE } from '../games.js'
import { BoardScene } from './BoardScene.jsx'

export default function BoardApp() {
  const { view, online, hostOnline, at } = useBoardSync()
  const scale = useStageScale()
  const [started, setStarted] = useState(false)
  const lastFx = useRef(null)
  const scene = useRef(null)

  const game = gameById(view?.lobby ?? view?.screen)
  useEffect(() => { document.title = `${game?.name ?? SITE}: TV board` }, [game])
  useEffect(() => {
    if (!view) return
    const fresh = lastFx.current !== null && view.fx.id !== lastFx.current
    lastFx.current = view.fx.id
    if (!fresh) return
    if (!view.muted) play(view.fx.type)
    // Animated directly: a CSS class would need a remount to replay.
    if (['dup', 'strike', 'wrong', 'caseHigh'].includes(view.fx.type) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scene.current.animate([0, -10, 10, -10, 10, 0].map((x) => ({ transform: `translateX(${x}px)` })), 450)
    }
  }, [view])

  const start = () => {
    unlockAudio()
    document.documentElement.requestFullscreen?.().catch(() => {})
    setStarted(true)
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <div className="absolute top-1/2 left-1/2 h-[900px] w-[1600px]" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <BoardScene view={view} at={at} muted={view?.muted} sceneRef={scene} />
      </div>
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        {(!online || !hostOnline) && <div className="border-4 border-[#17100b] bg-chalk px-4 py-1 text-xl font-bold" role="status">{online ? 'Waiting for the host' : 'Reconnecting'}</div>}
        {!started && (
          <button onClick={start} className="border-4 border-[#17100b] bg-mustard px-5 py-2 text-xl font-extrabold hover:bg-chalk">Start board: sound and full screen</button>
        )}
      </div>
    </main>
  )
}

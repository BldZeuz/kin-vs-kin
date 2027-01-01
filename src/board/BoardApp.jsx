import { useEffect, useRef, useState } from 'react'
import { loadCustomSounds, play, setTensionBed, unlockAudio } from '../audio/sfx.js'
import { playTune, stopTune } from '../audio/tunePlayer.js'
import { useStageScale } from '../components/hooks.js'
import { useBoardSync } from '../sync/useBoardSync.js'
import { gameById, SITE } from '../games.js'
import { BoardScene } from './BoardScene.jsx'
import { tensionLevel } from './StageFx.jsx'

export default function BoardApp() {
  const { view, online, hostOnline, at } = useBoardSync()
  const scale = useStageScale()
  const [started, setStarted] = useState(false)
  const lastFx = useRef(null)
  const scene = useRef(null)
  const lastTunePlay = useRef(null)
  const stealTimer = useRef(null)

  const game = gameById(view?.lobby ?? view?.screen)
  useEffect(() => { document.title = `${game?.name ?? SITE}: TV board` }, [game])
  useEffect(() => { loadCustomSounds() }, [])
  const bedMode = !started || view?.muted || view?.music === false ? 'off' : tensionLevel(view)
  useEffect(() => { setTensionBed(bedMode) }, [bedMode])
  useEffect(() => () => setTensionBed('off'), [])
  useEffect(() => () => clearTimeout(stealTimer.current), [])
  useEffect(() => {
    const pb = view?.tune?.playback
    if (!started || view?.muted || !pb?.playing) {
      stopTune()
      lastTunePlay.current = null
      return
    }
    if (lastTunePlay.current === pb.id) return
    lastTunePlay.current = pb.id
    playTune(pb)
  }, [started, view?.muted, view?.tune?.playback])
  useEffect(() => () => stopTune(), [])
  useEffect(() => {
    if (!view) return
    const fresh = lastFx.current !== null && view.fx.id !== lastFx.current
    lastFx.current = view.fx.id
    if (!fresh) return
    if (!view.muted) play(view.fx.type)
    // The third strike is heard first, then the other family's chance.
    clearTimeout(stealTimer.current)
    if (!view.muted && view.fx.type === 'strike' && view.classic?.phase === 'steal') {
      stealTimer.current = setTimeout(() => play('steal'), 1200)
    }
    // Animated directly: a CSS class would need a remount to replay.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !scene.current) return
    const t = view.fx.type
    if (['dup', 'strike', 'wrong', 'caseHigh', 'timeup'].includes(t)) {
      scene.current.animate(
        [
          { transform: 'translateX(0) rotate(0)' },
          { transform: 'translateX(-14px) rotate(-0.6deg)' },
          { transform: 'translateX(14px) rotate(0.6deg)' },
          { transform: 'translateX(-11px) rotate(-0.4deg)' },
          { transform: 'translateX(11px) rotate(0.4deg)' },
          { transform: 'translateX(-6px) rotate(0)' },
          { transform: 'translateX(0) rotate(0)' },
        ],
        { duration: 500, easing: 'ease-out' },
      )
    } else if (['win', 'deal', 'safe', 'airhorn', 'award', 'stealWin', 'dailyDouble'].includes(t)) {
      scene.current.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.025)' },
          { transform: 'scale(0.995)' },
          { transform: 'scale(1)' },
        ],
        { duration: 420, easing: 'cubic-bezier(0.2, 1.5, 0.4, 1)' },
      )
    } else if (['buzz', 'lock'].includes(t)) {
      scene.current.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }],
        { duration: 220, easing: 'ease-out' },
      )
    }
  }, [view])

  const start = () => {
    unlockAudio()
    loadCustomSounds()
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

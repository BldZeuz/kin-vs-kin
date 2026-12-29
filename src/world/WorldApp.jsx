import { useEffect, useRef } from 'react'
import { gameById, SITE } from '../games.js'
import { easeFlight, flight, lens, still } from './camera.js'
import { PORTALS } from './portals.js'
import { SCENES } from './Scenes.jsx'

const layer = 'absolute top-0 left-0 h-[900px] w-[1600px] origin-top-left'
const button = 'inline-block border-4 border-[#17100b] bg-tomato px-6 py-3 text-xl font-extrabold text-chalk shadow-[5px_5px_0_#17100b] hover:bg-[#a92717] active:translate-1 active:shadow-none'
const move = (el, p) => { el.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.scale})` }
const show = (el, on) => { if (el) el.style.display = on ? '' : 'none' }

// Moves the scenes straight from the scroll position, without re-rendering.
function useWorld(root, sections) {
  useEffect(() => {
    const parts = SCENES.map((_, i) => Object.fromEntries(['back', 'cover', 'front'].map((k) => [k, root.current.querySelector(`[data-part="${k}-${i}"]`)])))
    const words = sections.current.map((s) => s.querySelector('[data-words]'))
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    let l = null
    let frame = 0
    const draw = () => {
      frame = 0
      // The section under the top edge of the screen owns the camera.
      let i = SCENES.length - 1
      while (i > 0 && sections.current[i].getBoundingClientRect().top > 0.5) i--
      const box = sections.current[i].getBoundingClientRect()
      const f = Math.min(1, Math.max(0, -box.top / box.height))
      const portal = PORTALS[SCENES[i].id]
      const t = portal && !calm.matches ? easeFlight(f) : 0
      const f1 = portal && flight(l, portal, t)
      parts.forEach((p, n) => {
        const now = n === i
        const next = n === i + 1 && t > 0
        const peek = n === i + 1 && t === 0 && !SCENES[i].Cover
        Object.values(p).forEach((el) => show(el, now || next || peek))
        if (now) {
          const at = f1 ?? { back: still(l), front: still(l) }
          const gone = Math.min(1, Math.max(0, (t - 0.45) / 0.35))
          for (const [k, el] of Object.entries(p)) {
            if (!el) continue
            el.style.clipPath = ''
            el.style.zIndex = { back: 1, cover: 4, front: 5 }[k]
            el.style.opacity = k === 'front' ? 1 - gone : k === 'cover' ? 1 - Math.min(1, t / 0.12) : 1
            move(el, k === 'front' ? at.front : at.back)
          }
        } else if (next || peek) {
          const { left, top, right, bottom } = f1.window
          for (const [k, el] of Object.entries(p)) {
            if (!el) continue
            el.style.clipPath = `polygon(${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px)`
            el.style.zIndex = k === 'back' ? 2 : 3
            el.style.opacity = 1
            move(el, f1.next)
          }
        }
      })
      words.forEach((el, n) => {
        const seen = n === i ? (portal ? 1 - Math.min(1, Math.max(0, (f - 0.3) / 0.14)) : 1) : n === i + 1 ? Math.max(0, (f - 0.8) / 0.2) : 0
        el.style.opacity = seen
        el.style.pointerEvents = seen > 0.5 ? '' : 'none'
      })
    }
    const ask = () => { frame ||= requestAnimationFrame(draw) }
    const measure = () => { l = lens(root.current.clientWidth, root.current.clientHeight); ask() }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(root.current)
    window.addEventListener('scroll', ask, { passive: true })
    calm.addEventListener('change', ask)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      window.removeEventListener('scroll', ask)
      calm.removeEventListener('change', ask)
    }
  }, [root, sections])
}

function Words({ id }) {
  const game = gameById(id)
  if (id === 'street') {
    return (
      <div className="max-w-xl">
        <h1 className="font-sign text-[clamp(3.6rem,8.5vw,8.5rem)] leading-[0.95] text-[#ffd36b] [text-shadow:6px_6px_0_#17100b]">{SITE}</h1>
        <p className="mt-5 border-4 border-[#17100b] bg-chalk px-5 py-3 text-2xl leading-snug font-bold">Eight party games for your TV. You host from your own screen, and everyone else plays along.</p>
        <p className="mt-4 inline-block bg-[#17100b] px-4 py-1.5 text-xl font-extrabold text-[#ffd36b]">Scroll to walk in ↓</p>
      </div>
    )
  }
  if (id === 'party') {
    return (
      <div className="max-w-lg border-[6px] border-[#17100b] bg-chalk p-6 shadow-[9px_10px_0_#17100b]">
        <h2 className="font-sign text-5xl leading-none">Start the party</h2>
        <p className="mt-3 text-xl leading-snug">Open the host page on your laptop or phone. Then open the TV board on the big screen.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="/host" className={button}>Host a game</a>
          <a href="/board" className={`${button} bg-white! text-bark! hover:bg-mustard!`}>Open the TV board</a>
        </div>
      </div>
    )
  }
  return (
    <div className="max-w-md border-[6px] border-[#17100b] p-6 shadow-[9px_10px_0_#17100b]" style={{ background: game.bg, color: game.ink }}>
      <h2 className="font-sign text-[clamp(2.3rem,4vw,3.4rem)] leading-none text-balance">{game.name}</h2>
      <p className="mt-3 text-xl leading-snug">{game.tagline}</p>
      <p className="mt-3 text-lg font-extrabold">{game.players}</p>
    </div>
  )
}

export default function WorldApp() {
  const root = useRef(null)
  const sections = useRef([])
  useWorld(root, sections)
  useEffect(() => { document.title = SITE }, [])
  return (
    <div className="bg-night">
      <div ref={root} className="fixed inset-0 overflow-hidden bg-night" aria-hidden="true" inert>
        {SCENES.map(({ id, Back, Front, Cover }, i) => (
          <div key={id} className="contents">
            <div data-part={`back-${i}`} className={layer}><Back /></div>
            {Cover && <div data-part={`cover-${i}`} className={layer}><Cover /></div>}
            {Front && <div data-part={`front-${i}`} className={layer}><Front /></div>}
          </div>
        ))}
      </div>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-10 flex justify-end p-4">
        <a href="/host" className="pointer-events-auto border-4 border-[#17100b] bg-chalk px-4 py-1.5 text-lg font-extrabold hover:bg-mustard">Host a game</a>
      </header>
      <main className="relative">
        {SCENES.map(({ id }, i) => (
          <section key={id} id={id} ref={(el) => { sections.current[i] = el }} style={{ height: id === 'party' ? '100svh' : '230svh' }}>
            <div className="sticky top-0 flex h-svh items-end px-5 pb-8 lg:items-center lg:px-[5vw] lg:pb-0">
              <div data-words className="w-full"><Words id={id} /></div>
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}

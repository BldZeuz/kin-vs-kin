import { useEffect, useMemo, useRef, useState } from 'react'
import { BoardScene } from '../board/BoardScene.jsx'
import { publicState } from '../sync/publicState.js'

// Draws the same filtered state the TV receives, so the host can trust it.
export function TvPreview({ state, className = '' }) {
  const box = useRef(null)
  const [scale, setScale] = useState(0)
  const { view, at } = useMemo(() => ({ view: publicState(state, Date.now()), at: performance.now() }), [state])
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setScale(e.contentRect.width / 1600))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  return (
    <figure className={className}>
      <div className="border-[6px] border-bark bg-bark">
        <div ref={box} inert aria-hidden="true" className="relative aspect-video overflow-hidden bg-night">
          <div className="absolute top-0 left-0 h-[900px] w-[1600px] origin-top-left" style={{ transform: `scale(${scale})` }}>
            <BoardScene view={view} at={at} muted />
          </div>
        </div>
      </div>
      <figcaption className="mt-1 text-sm font-bold">On the TV now</figcaption>
    </figure>
  )
}

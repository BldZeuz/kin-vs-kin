import { useEffect, useState } from 'react'
import { clockLeft } from '../game/engine.js'

const LOOK = {
  main: 'bg-tomato text-chalk hover:bg-[#a92717]',
  yes: 'bg-bottle text-chalk hover:bg-[#173b2c]',
  plain: 'bg-white text-bark hover:bg-mustard',
}
export function Btn({ look = 'plain', big, className = '', ...props }) {
  return (
    <button type="button" {...props}
      className={`border-2 border-bark font-bold transition-[background-color,translate,box-shadow] disabled:cursor-not-allowed disabled:opacity-40 ${LOOK[look]} ${big ? 'px-6 py-3 text-xl shadow-[4px_4px_0_#2e1d14] enabled:active:translate-1 enabled:active:shadow-none' : 'px-3 py-1.5 text-base'} ${className}`} />
  )
}

export function HostClock({ clock, dispatch, onExpire }) {
  const [left, setLeft] = useState(clock.left)
  useEffect(() => {
    let id = null
    const tick = () => {
      const now = clockLeft(clock, Date.now())
      setLeft(now)
      if (now === 0 && clock.since !== null) { clearInterval(id); onExpire?.() }
    }
    id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [clock, onExpire])
  const running = clock.since !== null
  return (
    <div className="flex items-center gap-3">
      <span className={`min-w-20 border-2 border-bark px-3 text-center text-4xl leading-12 font-extrabold tabular-nums ${left <= 5000 ? 'bg-tomato text-chalk' : 'bg-mustard'}`} role="timer">{Math.ceil(left / 1000)}</span>
      <Btn onClick={() => dispatch({ type: running ? 'PAUSE' : 'RESUME' })} disabled={left === 0}>{running ? 'Pause clock' : 'Run clock'}</Btn>
    </div>
  )
}

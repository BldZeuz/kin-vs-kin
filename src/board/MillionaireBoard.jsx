import { Person } from '../art/Person.jsx'
import { Billboard, Lift, Tower, floorTop } from '../art/Rooftop.jsx'
import { Enter } from '../components/Enter.jsx'
import { Clock } from '../components/Clock.jsx'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'
import { RankGrid } from './Crowd.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const INK = '#17100b'
const icon = { fill: 'none', stroke: 'currentColor', strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' }
const LIFELINES = [
  ['fifty', '50:50', <g key="f"><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="5" /><path d="M24 5A19 19 0 0 1 24 43z" fill="currentColor" /></g>],
  ['phone', 'Call', <path key="p" {...icon} d="M11 7h8l4 11-6 4q4 8 10 11l4-6 11 4v8q-3 4-8 3Q10 37 8 14q-1-5 3-7z" transform="scale(.94) translate(0 1)" />],
  ['audience', 'Ask', <path key="a" {...icon} d="M10 42V26M24 42V10M38 42V20M5 42h38" />],
  ['switchQ', 'Switch', <path key="s" {...icon} d="M8 17h30M30 8l9 9-9 9M40 33H10M18 24l-9 9 9 9" />],
]
// Shrinks long text to fit its place.
const fit = (text, steps) => steps.find(([max]) => (text?.length ?? 0) <= max)[1]
const isPrize = (p) => p.amount > 0 || Boolean(p.label)

function statusLine(v) {
  const prize = formatRung(v.payout, v.currency)
  switch (v.phase) {
    case 'intro': return `${v.player.name}, ready to climb?`
    case 'question':
      if (v.phoneClock) return v.phoneClock.left === 0 ? 'The call is over!' : 'Calling a neighbor!'
      if (v.clock?.left === 0) return 'Time’s up!'
      return v.shownOptions < 4 ? `Floor ${v.rung + 1}` : `${v.player.name}, what is your answer?`
    case 'locked': return `${LETTERS[v.selected]} is the final answer`
    case 'result':
      if (v.lastOutcome === 'wrong') return isPrize(v.payout) ? `Down to the safe floor: ${prize}` : 'Not this time!'
      return v.ladder[v.rung].safe ? `Safe floor! ${prize} is locked in` : `Right! Up to ${prize}`
    case 'walked': return `Walks away with ${prize}`
    default: return ''
  }
}

function Option({ i, opt, selected, correct, percent }) {
  const revealed = correct !== null
  const right = revealed && correct === i
  const wrong = revealed && selected === i && !right
  const picked = !revealed && selected === i
  const out = opt?.eliminated && !right
  const look = right
    ? 'shimmer-sweep animate-pulse-glow bg-[#2f7a5b] text-chalk'
    : wrong
      ? 'bg-tomato text-chalk'
      : picked
        ? 'shimmer-sweep animate-pulse-glow bg-mustard text-[#17100b]'
        : 'bg-chalk text-[#17100b]'
  if (!opt || out) {
    return (
      <div className="flex items-center border-[5px] border-[#17100b] bg-[#173b2c] px-5 text-[#5c8573]" aria-label={out ? `${LETTERS[i]} removed` : undefined}>
        <span className="font-sign text-[44px]">{LETTERS[i]}</span>
      </div>
    )
  }
  return (
    <div className={`relative flex items-center gap-4 overflow-hidden border-[5px] border-[#17100b] pr-4 transition-colors ${percent !== null ? 'pb-[34px]' : ''} ${look} ${right || picked ? 'animate-pop' : ''}`}>
      <span className="relative flex w-[72px] shrink-0 items-center justify-center font-sign text-[44px]">{LETTERS[i]}</span>
      <span className="relative min-w-0 flex-1 leading-[1.08] font-extrabold text-balance wrap-anywhere" style={{ fontSize: fit(opt.text, [[16, 44], [26, 38], [44, 31], [999, 25]]) }}>{opt.text}</span>
      {(right || wrong) && <span className="relative font-sign text-[44px]" role="img" aria-label={right ? 'Right answer' : 'Wrong answer'}>{right ? '✓' : '✕'}</span>}
      {percent !== null && (
        <span className="absolute right-0 bottom-0 left-0 flex h-[34px] items-center border-t-4 border-[#17100b] bg-[#dfe9e2] text-[#17100b]">
          <span className="h-full origin-left animate-unroll bg-[#8fbfb4]" style={{ width: `${percent}%` }} />
          <span className="absolute right-3 text-[26px] font-extrabold tabular-nums">{percent}%</span>
        </span>
      )}
    </div>
  )
}

function Question({ v }) {
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <h1 key={v.question} className="flex h-[186px] animate-pop items-center justify-center px-4 text-center leading-[1.08] font-extrabold text-balance text-chalk"
        style={{ fontSize: fit(v.question, [[45, 62], [75, 54], [110, 44], [999, 36]]) }}>{v.question}</h1>
      <Enter key={`answers ${v.question}`} move="answers" className="grid flex-1 grid-cols-2 grid-rows-2 gap-4">
        {v.options.map((opt, i) => <Option key={i} i={i} opt={opt} selected={v.selected} correct={v.correct} percent={v.audience ? v.audience[i] : null} />)}
      </Enter>
    </div>
  )
}

function NextFloor({ v }) {
  const rung = v.ladder[v.rung]
  const prize = formatRung(rung, v.currency)
  const roof = v.rung === v.ladder.length - 1
  return (
    <div key={v.rung} className="flex h-full animate-drop flex-col items-center justify-center text-center">
      <div className="font-sign text-[138px] leading-none text-[#ffd36b] [text-shadow:6px_6px_0_#17100b]">{roof ? 'The rooftop' : `Floor ${v.rung + 1}`}</div>
      <div className="mt-9 bg-[#17100b] px-10 py-3 leading-tight font-extrabold text-chalk" style={{ fontSize: fit(prize, [[12, 78], [999, 54]]) }}>{prize}</div>
      {rung.safe && <div className="mt-7 animate-stamp border-[4px] border-[#17100b] bg-mustard px-6 py-1 text-[38px] font-extrabold text-[#17100b] shadow-[5px_5px_0_#17100b]">★ Safe floor</div>}
    </div>
  )
}

const NamePlate = ({ player, className = '' }) => {
  const { hex, ink } = paint(player.color)
  return <div className={`truncate border-[5px] border-[#17100b] px-5 text-center font-extrabold ${className}`} style={{ background: hex, color: ink }}>{player.name}</div>
}

// Where everyone stands between turns and at the end.
function Standings({ v }) {
  const { results, final, champions } = v.standings
  const value = (x) => (x ? x.payout.amount : -1)
  const order = v.contestants.map((_, i) => i).sort((a, b) => Number(champions.includes(b)) - Number(champions.includes(a)) || value(results[b]) - value(results[a]) || a - b)
  const names = champions.map((i) => v.contestants[i].name)
  const title = !final ? 'So far' : names.length > 2 ? 'It’s a tie!' : names.length ? `${names.join(' & ')} ${names.length > 1 ? 'tie' : 'wins'}!` : 'The roof wins!'
  return (
    <div className="flex h-full flex-col px-8 py-5">
      <h1 className="animate-drop text-center font-sign leading-[1.15] whitespace-nowrap text-[#ffd36b] [text-shadow:5px_5px_0_#17100b]" style={{ fontSize: fit(title, [[16, 92], [24, 68], [999, 48]]) }}>{title}</h1>
      {order.length > 6 ? (
        <RankGrid className="mt-2" perColumn={order.length > 16 ? 10 : 8} items={order.map((i) => ({
          key: i, name: v.contestants[i].name, color: v.contestants[i].color, best: champions.includes(i), dim: !results[i],
          value: results[i] ? formatRung(results[i].payout, v.currency) : i === v.turn + 1 ? 'Up next' : 'Waiting',
        }))} />
      ) : <ol className="mt-3 flex flex-1 flex-col justify-center gap-[9px]">
        {order.map((i) => {
          const x = results[i]
          const best = champions.includes(i)
          const prize = x && formatRung(x.payout, v.currency)
          return (
            <li key={i} className={`flex h-[60px] items-center gap-5 border-[5px] border-[#17100b] pr-5 ${best ? 'bg-mustard' : 'bg-chalk'} text-[#17100b] ${x ? '' : 'opacity-60'}`}>
              <NamePlate player={v.contestants[i]} className="-my-[5px] -ml-[5px] w-[330px] shrink-0 text-[36px] leading-[50px]" />
              <span className="text-[30px] font-bold whitespace-nowrap">{!x ? (i === v.turn + 1 ? 'Up next' : 'Still to climb') : x.won ? 'Rooftop' : x.floor ? `Floor ${x.floor}` : 'Ground floor'}</span>
              {x && <span className="ml-auto text-[40px] font-extrabold whitespace-nowrap">{prize}</span>}
            </li>
          )
        })}
      </ol>}
    </div>
  )
}

function Ending({ v }) {
  const prize = formatRung(v.payout, v.currency)
  return (
    <div className="flex h-full animate-drop flex-col items-center justify-center text-center">
      <div className="max-w-full font-sign leading-[1.1] text-[#ffd36b] [text-shadow:6px_6px_0_#17100b]" style={{ fontSize: fit(v.player.name, [[7, 150], [10, 120], [999, 92]]) }}>{v.player.name}</div>
      <div className="mt-2 text-[52px] font-extrabold text-chalk">{v.won ? 'made it to the rooftop!' : isPrize(v.payout) ? 'takes home' : 'gave it a good try!'}</div>
      {isPrize(v.payout) && <div className="mt-7 border-[6px] border-[#17100b] bg-mustard px-12 leading-[1.3] font-extrabold text-[#17100b]" style={{ fontSize: fit(prize, [[10, 104], [999, 64]]) }}>{prize}</div>}
    </div>
  )
}

// Finished players wait beside the floor they reached.
function Parked({ v }) {
  const n = v.ladder.length
  const floorOf = (x) => (x.won ? n - 1 : Math.max(0, x.floor - 1))
  const crowd = {}
  for (const x of v.standings.results) if (x) crowd[floorOf(x)] = (crowd[floorOf(x)] ?? 0) + 1
  const at = {}
  return v.contestants.map((p, i) => {
    const x = v.standings.results[i]
    if (!x) return null
    const floor = floorOf(x)
    // A busy floor squeezes together instead of spreading over the sign.
    const step = Math.min(x.won ? 44 : 26, (x.won ? 220 : 130) / Math.max(1, crowd[floor] - 1))
    const spot = (at[floor] = (at[floor] ?? -1) + 1)
    const best = v.standings.champions.includes(i)
    const top = floorTop(floor, n) + (x.won ? 14 : 0)
    return (
      <div key={i} className="absolute" style={{ left: (x.won ? 1208 : 1134) + spot * (x.won ? step : -step), top: Math.min(top - (x.won ? 0 : 30), 790), zIndex: 40 - spot }}>
        <Person seed={p.seed} size={54} hop={best} />
        {!x.won && <span className="absolute top-[86px] -left-[6px] h-[14px] border-4 border-[#17100b] bg-mustard" style={{ width: 70 + spot * step }} />}
      </div>
    )
  })
}

export function MillionaireBoard({ view: v, at, muted }) {
  const clock = v.phoneClock ?? v.clock
  const resting = v.phase === 'over' || v.phase === 'standings'
  const now = formatRung(v.phase === 'result' || v.phase === 'walked' ? v.payout : v.currentPayout, v.currency)
  const reached = v.phase === 'over' && v.won ? v.ladder.length - 1 : Math.min(v.rung, v.ladder.length - 1)
  return (
    <>
      <Tower ladder={v.ladder} rung={resting ? null : v.rung} cleared={v.phase === 'standings' ? 0 : v.cleared} currency={v.currency} party={v.celebrate} />
      {v.phase === 'standings' ? <Parked v={v} /> : <Lift player={v.player} rung={reached} n={v.ladder.length} hop={v.lastOutcome === 'correct'} />}
      <Billboard>
        {v.phase === 'standings' ? <Standings v={v} /> : v.phase === 'over' ? <Ending v={v} /> : v.phase === 'intro' ? <NextFloor v={v} /> : <Question v={v} />}
      </Billboard>
      {!resting && (
        <>
          <div className="absolute top-[662px] left-[34px] flex h-[134px] w-[1024px] items-center justify-between">
            <div className="w-[300px]">
              <NamePlate player={v.player} className="text-[34px] leading-[44px]" />
              <div className="-mt-[5px] flex h-[74px] items-center justify-between border-[5px] border-[#17100b] bg-chalk px-4">
                <span className="text-[26px] leading-none font-bold">Now at</span>
                <span className="font-extrabold whitespace-nowrap text-[#17100b]" style={{ fontSize: fit(now, [[8, 42], [14, 30], [999, 19]]) }}>{now}</span>
              </div>
            </div>
            <ul className="flex gap-4" aria-label="Lifelines">
              {LIFELINES.filter(([key]) => v.lifelines[key].enabled).map(([key, label, art]) => {
                const { used } = v.lifelines[key]
                return (
                  <li key={key} className={`w-[100px] text-center text-[26px] leading-none font-extrabold ${used ? 'text-chalk/60' : 'text-chalk'}`}>
                    <svg viewBox="0 0 48 48" className={`mx-auto mb-2 h-[88px] w-[88px] rounded-full border-[5px] border-[#17100b] p-[12px] ${used ? 'bg-[#33504f] text-[#17100b]' : 'bg-mustard text-[#17100b]'}`} aria-hidden="true">
                      {art}
                      {used && <path d="M4 44L44 4" stroke="#e2583f" strokeWidth="6" />}
                    </svg>
                    {label}{used && <span className="sr-only"> used</span>}
                  </li>
                )
              })}
            </ul>
            <div className="flex w-[150px] justify-center">{clock && <Clock clock={clock} at={at} size={134} muted={muted} />}</div>
          </div>
          <div className="absolute bottom-[14px] left-[34px] flex w-[1024px] justify-center" key={statusLine(v)}>
            <div className="max-w-full animate-pop truncate border-[5px] bg-chalk px-8 text-[38px] leading-[50px] font-extrabold" style={{ borderColor: INK }} role="status">{statusLine(v)}</div>
          </div>
        </>
      )}
    </>
  )
}

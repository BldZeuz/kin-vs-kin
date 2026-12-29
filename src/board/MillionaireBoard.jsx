import { animate, createTimeline } from 'animejs'
import { HotSeatStage, LINE, Lozenge, moodOf, ORANGE, Seat } from '../art/HotSeat.jsx'
import { Enter } from '../components/Enter.jsx'
import { Clock } from '../components/Clock.jsx'
import { useEnter, useFleeting } from '../components/motion.js'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'
import { RankGrid } from './Crowd.jsx'
import { MoneyLadder } from './MoneyLadder.jsx'

const LETTERS = ['A', 'B', 'C', 'D']
const HOST_SEED = 9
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
    case 'intro': return v.rung === v.ladder.length - 1 ? `${v.player.name}, this is for the top prize!` : `${v.player.name}, are you ready?`
    case 'question':
      if (v.phoneClock) return v.phoneClock.left === 0 ? 'The call is over!' : 'Calling a neighbor!'
      if (v.clock?.left === 0) return 'Time’s up!'
      return v.shownOptions < 4 ? `For ${formatRung(v.ladder[v.rung], v.currency)}` : `${v.player.name}, what is your answer?`
    case 'locked': return `${LETTERS[v.selected]} is the final answer`
    case 'result':
      if (v.lastOutcome === 'wrong') return isPrize(v.payout) ? `Leaves with the safe amount: ${prize}` : 'Not this time!'
      return v.ladder[v.rung].safe ? `${prize} is safe now` : `Right! Up to ${prize}`
    case 'walked': return `Walks away with ${prize}`
    default: return ''
  }
}

// The right answer blinks green, then stays green.
function Blink({ w, h }) {
  const ref = useEnter((el) => animate(el, { opacity: [0, 1], duration: 150, loop: 6, alternate: true, ease: 'linear' }))
  return <div ref={ref} className="absolute inset-0"><Lozenge x={0} y={0} w={w} h={h} look="right" tails={false} /></div>
}

const W = 655
const H = 78
function Option({ i, opt, selected, correct }) {
  const right = correct === i
  const picked = selected === i
  const gone = !opt || (opt.eliminated && !right)
  const wrong = correct !== null && picked && !right
  const place = { x: i % 2 ? 815 : 130, y: i < 2 ? 692 : 786, w: W, h: H }
  return (
    <Lozenge {...place} tails={false} look={picked ? 'picked' : 'dark'} aria-label={opt && gone ? `${LETTERS[i]} removed` : undefined}>
      {right && <Blink w={W} h={H} />}
      {!gone && (
        <Enter move="type" className={`relative flex min-w-0 flex-1 items-center gap-4 ${right ? 'text-white' : ''}`} style={{ '--i': i }}>
          <span className="text-[40px] font-extrabold" style={{ color: picked || right ? 'currentColor' : ORANGE }}>{LETTERS[i]}:</span>
          <span className="min-w-0 flex-1 leading-[1.02] font-extrabold text-balance wrap-anywhere" style={{ fontSize: fit(opt.text, [[24, 40], [34, 32], [60, 27], [999, 21]]) }}>{opt.text}</span>
          {(right || wrong) && <span className="text-[44px] leading-none font-extrabold" role="img" aria-label={right ? 'Right answer' : 'Wrong answer'}>{right ? '✓' : '✕'}</span>}
        </Enter>
      )}
    </Lozenge>
  )
}

const Question = ({ v }) => (
  <>
    <Lozenge key={v.question} x={130} y={546} w={1340} h={128}>
      <Enter move="type" className="w-full text-center leading-[1.08] font-extrabold text-balance text-white" role="heading" aria-level="1"
        style={{ fontSize: fit(v.question, [[52, 50], [110, 42], [160, 35], [999, 29]]) }}>{v.question}</Enter>
    </Lozenge>
    {[731, 825].map((y) => <div key={y} className="absolute h-[4px]" style={{ top: y - 2, left: -3000, width: 7600, background: LINE }} />)}
    {v.options.map((opt, i) => <Option key={`${i} ${v.question}`} i={i} opt={opt} selected={v.selected} correct={v.correct} />)}
  </>
)

// What the next question is worth.
function Stake({ v }) {
  const rung = v.ladder[v.rung]
  const prize = formatRung(rung, v.currency)
  return (
    <Enter key={v.rung} move="zoom" className="absolute inset-0">
      <div className="absolute inset-x-0 top-[566px] text-center text-[52px] leading-none font-extrabold text-white">Question {v.rung + 1}</div>
      <Lozenge x={330} y={640} w={940} h={150}><div className="w-full text-center leading-none font-extrabold" style={{ color: ORANGE, fontSize: fit(prize, [[12, 100], [999, 58]]) }}>{prize}</div></Lozenge>
      {rung.safe && <div className="absolute inset-x-0 top-[808px] text-center text-[38px] leading-none font-extrabold text-white">A right answer makes this amount safe</div>}
    </Enter>
  )
}

// The new total, shown for a moment after the green blink.
function Won({ prize }) {
  const here = useFleeting(4300)
  const ref = useEnter((el) => createTimeline()
    .add(el, { scaleX: [0, 1], opacity: [0, 1], duration: 460, ease: 'outExpo' }, 1000)
    .add(el, { opacity: 0, scale: 1.12, duration: 320, ease: 'inQuad' }, 3900))
  return here && (
    <div ref={ref} className="absolute inset-0 z-20">
      <Lozenge x={230} y={362} w={720} h={118} look="gold"><div className="w-full text-center leading-none font-extrabold" style={{ fontSize: fit(prize, [[12, 84], [999, 50]]) }}>{prize}</div></Lozenge>
    </div>
  )
}

function Votes({ percents }) {
  return (
    <Enter move="slide" className="absolute top-[130px] left-[34px] flex h-[366px] w-[290px] items-end justify-around rounded-[14px] border-[4px] bg-[#040822] px-3 pt-3 pb-2" style={{ borderColor: LINE }} aria-label="How the block voted">
      {percents.map((p, i) => (
        <div key={i} className="flex h-full w-[58px] flex-col items-center justify-end font-extrabold text-white">
          <span className="text-[26px] leading-tight tabular-nums">{p}%</span>
          <span className="w-full origin-bottom animate-grow rounded-t-[4px]" style={{ height: `${p * 0.68}%`, minHeight: 4, background: `linear-gradient(#7fb0ff, #2348c8)` }} />
          <span className="text-[34px] leading-[42px]" style={{ color: ORANGE }}>{LETTERS[i]}</span>
        </div>
      ))}
    </Enter>
  )
}

const Lifelines = ({ v }) => (
  <ul className="absolute top-[22px] left-[34px] flex gap-3" aria-label="Lifelines">
    {LIFELINES.filter(([key]) => v.lifelines[key].enabled).map(([key, label, art]) => {
      const { used } = v.lifelines[key]
      return (
        <li key={key} className={`flex w-[118px] flex-col items-center text-[24px] leading-none font-extrabold transition-opacity duration-500 ${used ? 'text-white/45' : 'text-white'}`}>
          <svg viewBox="-16 0 80 48" className="mb-1.5 w-full overflow-visible" aria-hidden="true">
            <ellipse cx="24" cy="24" rx="38" ry="23" fill={used ? '#0a1130' : '#1c3fc4'} stroke={LINE} strokeWidth="2.5" />
            <g transform="translate(9.6 9.6) scale(.6)">{art}</g>
            {used && <path d="M-6 8L54 40M54 8L-6 40" stroke="#ff3b3b" strokeWidth="5" strokeLinecap="round" />}
          </svg>
          {label}{used && <span className="sr-only"> used</span>}
        </li>
      )
    })}
  </ul>
)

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
  const title = !final ? 'So far' : names.length > 2 ? 'It’s a tie!' : names.length ? `${names.join(' & ')} ${names.length > 1 ? 'tie' : 'wins'}!` : 'No winner this time!'
  return (
    <div className="flex h-full flex-col px-8 py-5">
      <h1 className="animate-drop text-center font-sign leading-[1.15] whitespace-nowrap text-[#ffc05a]" style={{ fontSize: fit(title, [[16, 92], [24, 68], [999, 48]]) }}>{title}</h1>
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
              <span className="text-[30px] font-bold whitespace-nowrap">{!x ? (i === v.turn + 1 ? 'Up next' : 'Still to play') : x.won ? 'Won it all' : `${x.floor} right`}</span>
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
    <Enter move="zoom" className="absolute inset-0">
      <div className="absolute inset-x-0 top-[548px] text-center leading-none font-extrabold text-white" style={{ fontSize: fit(v.player.name, [[12, 80], [999, 60]]) }}>{v.player.name}</div>
      <div className="absolute inset-x-0 top-[636px] text-center text-[42px] leading-none font-extrabold text-white">{v.won ? 'wins the top prize!' : isPrize(v.payout) ? 'takes home' : 'gave it a good try!'}</div>
      {isPrize(v.payout) && <Lozenge x={280} y={700} w={1040} h={160} look="gold"><div className="w-full text-center leading-none font-extrabold" style={{ fontSize: fit(prize, [[12, 116], [999, 64]]) }}>{prize}</div></Lozenge>}
    </Enter>
  )
}

export function MillionaireBoard({ view: v, at, muted }) {
  const clock = v.phoneClock ?? v.clock
  const now = formatRung(['result', 'walked', 'over'].includes(v.phase) ? v.payout : v.currentPayout, v.currency)
  const { hex, ink } = paint(v.player.color)
  const line = statusLine(v)
  return (
    <>
      <MoneyLadder ladder={v.ladder} rung={v.phase === 'standings' || (v.phase === 'over' && !v.won) ? null : v.rung} cleared={v.phase === 'standings' ? 0 : v.cleared} currency={v.currency} />
      {v.phase === 'standings' ? (
        <div className="absolute top-[34px] left-[40px] h-[830px] w-[1120px] rounded-[18px] border-[5px] bg-[#040822]/90" style={{ borderColor: LINE }}><Standings v={v} /></div>
      ) : (
        <>
          <Seat x={350} seed={v.player.seed} hop={v.celebrate || (v.phase === 'result' && v.lastOutcome === 'correct')}>
            <div className="truncate rounded-[8px] px-2 text-[30px] leading-[42px] font-extrabold" style={{ background: hex, color: ink }}>{v.player.name}</div>
            <div className="mt-2 leading-none font-extrabold whitespace-nowrap text-white" style={{ fontSize: fit(now, [[9, 36], [15, 24], [999, 16]]) }}>{now}</div>
          </Seat>
          <Seat x={650} seed={HOST_SEED}><div className="rounded-[8px] bg-[#dfe8ff] text-[30px] leading-[42px] font-extrabold text-[#04081c]">Host</div></Seat>
          {v.phase !== 'over' && <Lifelines v={v} />}
          {v.phase !== 'over' && v.audience && <Votes percents={v.audience} />}
          {v.phase !== 'over' && clock && <div className="absolute top-[330px] left-[990px]"><Clock clock={clock} at={at} size={150} muted={muted} /></div>}
          {v.phase === 'over' ? <Ending v={v} /> : v.phase === 'intro' ? <Stake v={v} /> : <Question v={v} />}
          {v.phase === 'result' && v.lastOutcome === 'correct' && <Won key={v.rung} prize={now} />}
          {line && <div className="absolute top-[486px] left-[130px] flex w-[1000px] justify-center"><div key={line} role="status" className="max-w-full animate-pop truncate rounded-full bg-[#dfe8ff] px-8 text-[32px] leading-[46px] font-extrabold text-[#04081c]">{line}</div></div>}
        </>
      )}
    </>
  )
}

export const MillionaireStage = ({ view }) => <HotSeatStage mood={moodOf(view)} />

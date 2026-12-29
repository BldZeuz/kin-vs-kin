import { animate, createTimeline, stagger } from 'animejs'
import { BoardFrame, Digits, StatusBar } from '../art/SurveyStage.jsx'
import { AnswerPanel, EmptyPanel } from '../components/AnswerPanel.jsx'
import { Clock } from '../components/Clock.jsx'
import { TeamDesk } from '../components/TeamDesk.jsx'
import { useCountUp } from '../components/hooks.js'
import { useEnter, useFleeting } from '../components/motion.js'
import { RoundWinner } from './Announce.jsx'

const WORTH = { 1: 'Single points', 2: 'Double points', 3: 'Triple points' }

function statusLine(v) {
  const name = (i) => v.families[i].name
  const player = (i) => v.families[i].players[v.pair % v.families[i].players.length]
  switch (v.phase) {
    case 'intro': return `${player(0)} and ${player(1)}, step up!`
    case 'buzz': return 'First to buzz in answers!'
    case 'answer': return `${player(v.answering)}, your answer?`
    case 'choose': return `${name(v.winner)}: play or pass?`
    case 'play': return `${v.families[v.control].players[v.turn]}, you're up`
    case 'steal': return `${name(v.stealing)} can steal!`
    case 'award':
      if (v.award.how === 'steal') return `${name(v.award.family)} stole ${v.award.points} points`
      if (v.award.how === 'defend') return `${name(v.award.family)} kept ${v.award.points} points`
      return `${name(v.award.family)} won ${v.award.points} points`
    default: return ''
  }
}

const activePlayer = (v, f) => {
  const pair = v.pair % v.families[f].players.length
  if (v.phase === 'intro' || v.phase === 'buzz' || (v.phase === 'answer' && v.answering === f) || (v.phase === 'choose' && v.winner === f)) return pair
  return v.phase === 'play' && v.control === f ? v.turn : null
}

const badgeFor = (v, f) => {
  if (v.phase === 'play' && v.control === f) return 'Playing'
  if (v.phase === 'steal' && v.stealing === f) return 'Stealing'
  return null
}

// Numbers run down the left column, then down the right one.
function Slots({ answers }) {
  const ref = useEnter((el) => animate(el.querySelectorAll('[data-slot]'), { scaleY: [0, 1], opacity: [0, 1], duration: 420, delay: stagger(55), ease: 'outBack(1.3)' }))
  if (answers.length === 1) return <div ref={ref} className="flex h-full items-center justify-center"><AnswerPanel answer={answers[0]} n={1} w={760} h={150} /></div>
  const rows = Math.max(4, Math.ceil(answers.length / 2))
  const h = (384 - (rows - 1) * 10) / rows
  return (
    <div ref={ref} className="grid h-full grid-flow-col justify-between gap-y-[10px]" style={{ gridTemplateRows: `repeat(${rows}, ${h}px)` }}>
      {Array.from({ length: rows * 2 }, (_, i) => (i < answers.length ? <AnswerPanel key={i} answer={answers[i]} n={i + 1} w={474} h={h} /> : <EmptyPanel key={i} w={474} h={h} />))}
    </div>
  )
}

function RoundTitle({ v }) {
  const ref = useEnter((el) => createTimeline()
    .add(el.children[0], { scale: [2.4, 1], opacity: [0, 1], duration: 520, ease: 'outExpo' }, 0)
    .add(el.children[1], { scaleX: [0, 1], duration: 420, ease: 'outBack' }, 300))
  return (
    <div ref={ref} className="flex h-full flex-col items-center justify-center text-center">
      <div className={`font-sign whitespace-nowrap leading-[1.1] text-[#ffc93c] [text-shadow:6px_7px_0_#0b1330] ${v.tiebreak ? 'text-[126px]' : 'text-[156px]'}`}>{v.tiebreak ? 'Tie-breaker' : `Round ${v.round + 1}`}</div>
      <div className="mt-3 rounded-full bg-white px-10 py-1.5 text-[44px] font-extrabold text-[#0b1330]">{v.tiebreak ? 'Top answer wins the game' : WORTH[v.multiplier]}</div>
    </div>
  )
}

const Cross = ({ size, dim }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
    <rect x="5" y="5" width="90" height="90" rx="10" fill={dim ? '#0c1640' : '#0a0d24'} stroke={dim ? '#3a4a92' : '#ff3b3b'} strokeWidth="8" />
    <path d="M28 28L72 72M72 28L28 72" stroke={dim ? '#26357a' : '#ff3b3b'} strokeWidth="17" strokeLinecap="round" />
  </svg>
)

const Strikes = ({ count }) => (
  <div className="flex gap-3" role="img" aria-label={`${count} of 3 strikes`}>
    {[0, 1, 2].map((i) => <span key={`${i}${i < count}`} className={i < count ? 'animate-stick' : ''}><Cross size={84} dim={i >= count} /></span>)}
  </div>
)

// The big red crosses for a wrong answer.
function BigStrikes({ count }) {
  const here = useFleeting(1350)
  const ref = useEnter((el) => createTimeline()
    .add(el.children, { scale: [2.6, 1], opacity: [0, 1], rotate: [-14, 0], duration: 300, delay: stagger(80), ease: 'outExpo' }, 0)
    .add(el.children, { scale: 0.7, opacity: 0, duration: 260, ease: 'inQuad' }, 1050))
  return here && <div ref={ref} className="pointer-events-none absolute inset-x-0 top-[312px] z-30 flex justify-center gap-8 drop-shadow-[0_12px_0_rgba(11,8,38,.6)]" aria-hidden="true">{Array.from({ length: count }, (_, i) => <Cross key={i} size={300} />)}</div>
}

export function ClassicBoard({ view: v, fx, at, muted }) {
  const isAward = v.phase === 'award' && Boolean(v.award)
  // The bank empties as the winning family's score climbs.
  const bank = useCountUp(isAward ? 0 : v.bank, isAward ? 1100 : 500)
  const roundKey = `${v.round}-${v.tiebreak}`
  const crosses = fx.type === 'strike' ? v.strikes : fx.type === 'miss' || fx.type === 'stealFail' ? 1 : 0
  // Turning over a leftover answer sends the winner banner away early.
  const announcing = isAward && ['award', 'stealWin', 'stealFail'].includes(fx.type)
  return (
    <>
      {v.families.map((f, i) => (
        <TeamDesk key={i} family={f} side={i} active={activePlayer(v, i)} badge={badgeFor(v, i)}
          hopping={(isAward && v.award.family === i) || (v.phase === 'steal' && v.stealing === i)}
          winner={isAward && v.award.family === i} dimmed={isAward && v.award.family !== i}
          won={isAward && v.award.family === i ? v.award.points : null} />
      ))}
      {!v.tiebreak && (
        <div className="absolute top-[14px] left-[680px] w-[240px]">
          <Digits size={82} className="h-[98px]"><span aria-label={`Bank ${v.bank}`}>{bank}</span></Digits>
          {v.multiplier > 1 && <span className="absolute -right-[72px] top-[20px] animate-pop rounded-full border-[4px] border-[#0b1330] bg-[#ffc93c] px-3 text-[38px] leading-[50px] font-extrabold text-[#0b1330]">x{v.multiplier}</span>}
        </div>
      )}
      {v.question && (
        <div key={`${v.question}-${v.questionEn ?? ''}`} className="absolute top-[124px] left-[290px] flex h-[112px] w-[1020px] animate-pop flex-col items-center justify-center rounded-[20px] border-[5px] border-[#ffc93c] bg-[#0c1640] px-8 text-center text-white">
          <h1 className="leading-[1.02] font-extrabold text-balance" style={{ fontSize: v.questionEn ? (v.question.length > 62 ? 31 : 38) : (v.question.length > 62 ? 41 : 50) }}>{v.question}</h1>
          {v.questionEn && <p className="mt-1 text-[24px] leading-tight font-bold text-[#ffe08a] text-balance">{v.questionEn}</p>}
        </div>
      )}
      <BoardFrame x={270} y={246} w={1060} h={452}>
        {v.phase === 'intro' ? <RoundTitle key={roundKey} v={v} /> : <Slots key={roundKey} answers={v.answers} />}
      </BoardFrame>
      <div className="absolute top-[710px] left-[290px] flex h-[100px] w-[1020px] items-center justify-center">
        {!v.tiebreak && <Strikes count={v.strikes} />}
        <div className="absolute right-[10px]">{v.clock && <Clock clock={v.clock} at={at} size={112} muted={muted} />}</div>
      </div>
      <StatusBar hot={v.phase === 'steal'}>{statusLine(v)}</StatusBar>
      {crosses > 0 && <BigStrikes key={fx.id} count={crosses} />}
      {announcing && (
        <RoundWinner key={`${roundKey}-${v.award.family}`} family={v.families[v.award.family]} points={v.award.points}
          label={{ steal: 'Steals the round!', defend: 'Keeps the points!' }[v.award.how] ?? 'Wins the round!'} wait={fx.type === 'stealFail' ? 1250 : 850} />
      )}
    </>
  )
}

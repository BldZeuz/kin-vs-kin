import { Banner, Plywood, Table, Till } from '../art/Scenery.jsx'
import { Tomato, Splat } from '../art/Tomato.jsx'
import { AnswerSign } from '../components/AnswerSign.jsx'
import { Clock } from '../components/Clock.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { useCountUp } from '../components/hooks.js'
import { paint } from '../components/palette.js'

const WORTH = { 1: 'Single points', 2: 'Double points', 3: 'Triple points' }

function statusLine(v) {
  const name = (i) => v.families[i].name
  const player = (i) => v.families[i].players[v.pair % v.families[i].players.length]
  switch (v.phase) {
    case 'intro': return `${player(0)} and ${player(1)}, step up!`
    case 'buzz': return 'First to call it answers!'
    case 'answer': return `${player(v.answering)}, your answer?`
    case 'choose': return `${name(v.winner)}: play or pass?`
    case 'play': return `${v.families[v.control].players[v.turn]}, you're up`
    case 'steal': return `${name(v.stealing)} can steal it!`
    case 'award':
      if (v.award.how === 'steal') return `${name(v.award.family)} steals ${v.award.points} pts!`
      if (v.award.how === 'defend') return `${name(v.award.family)} keeps ${v.award.points} pts!`
      return `${name(v.award.family)} wins the round! +${v.award.points} pts`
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
  return v.phase === 'award' && v.award.family === f ? `+${v.award.points}` : null
}

function Signs({ answers }) {
  const n = answers.length
  const perRow = n === 1 ? 1 : n === 4 ? 2 : n <= 6 ? 3 : 4
  const width = n === 1 ? 560 : perRow <= 3 ? 318 : 244
  const rows = n > perRow ? [answers.slice(0, perRow), answers.slice(perRow)] : [answers]
  return (
    <div className="flex h-full flex-col justify-evenly px-3 pb-2">
      {rows.map((row, r) => (
        <div key={r} className="relative flex justify-center gap-4">
          <div className="absolute -top-1 right-2 left-2 h-2 bg-[#17100b]" />
          {row.map((a, i) => <AnswerSign key={i} answer={a} n={r * perRow + i} width={width} height={164} />)}
        </div>
      ))}
    </div>
  )
}

const Strikes = ({ count }) => (
  <div className="flex gap-3" aria-label={`${count} of 3 strikes`}>
    {[0, 1, 2].map((i) => (
      <div key={i} className="relative flex h-[104px] w-[108px] items-center justify-center border-[5px] border-[#17100b] bg-[#8a5c30]">
        <span className="absolute inset-x-0 top-[30px] h-[4px] bg-[#6f4826]" /><span className="absolute inset-x-0 top-[62px] h-[4px] bg-[#6f4826]" />
        {i < count ? <Splat size={128} className="relative shrink-0 animate-stick" /> : <span className="relative opacity-30 brightness-0"><Tomato size={62} /></span>}
      </div>
    ))}
  </div>
)

function RoundWinnerBanner({ family, points, how, side }) {
  const { hex, ink } = paint(family.color)
  const eyebrow = how === 'steal' ? '★ STEAL SUCCESSFUL! ★'
    : how === 'defend' ? '★ STEAL BLOCKED! ★'
      : '★ ROUND WINNER! ★'
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[174px] z-20 flex flex-col items-center">
      <div className="animate-stamp flex flex-col items-center">
        <div className="-mb-3 z-10 border-[4px] border-[#17100b] bg-mustard px-5 py-0.5 text-[24px] leading-tight font-extrabold tracking-wide text-[#17100b] shadow-[4px_4px_0_#17100b]">
          {eyebrow}
        </div>
        <div className="flex items-center gap-4 border-[6px] border-[#17100b] px-7 py-2 shadow-[8px_8px_0_#17100b]" style={{ background: hex, color: ink }}>
          {side === 0 && <span className="font-sign text-[44px] leading-none" aria-hidden="true">←</span>}
          <span className="font-sign text-[46px] leading-none whitespace-nowrap">{family.name}</span>
          <span className="border-[4px] border-[#17100b] bg-[#ffd36b] px-4 py-1 font-sign text-[34px] leading-none text-[#17100b] whitespace-nowrap">
            +{points} PTS
          </span>
          {side === 1 && <span className="font-sign text-[44px] leading-none" aria-hidden="true">→</span>}
        </div>
      </div>
    </div>
  )
}

function PointsTransfer({ side }) {
  const left = side === 0
  const d = left ? 'M510 720 Q310 560 220 395' : 'M510 720 Q980 510 1380 395'
  const head = left ? '220,395 256,392 242,428' : '1380,395 1344,392 1358,428'
  const mid = left ? { mx: '-190px', my: '-185px' } : { mx: '460px', my: '-210px' }
  const dest = left ? { tx: '-290px', ty: '-325px' } : { tx: '870px', ty: '-325px' }
  const tokens = [0, 1, 2, 3, 4, 5, 6]
  return (
    <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
      <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible">
        <path d={d} fill="none" stroke="#17100b" strokeWidth="18" strokeLinecap="round" opacity="0.55" />
        <path d={d} fill="none" stroke="#ffd36b" strokeWidth="10" strokeLinecap="round" strokeDasharray="18 18" className="animate-dash-flow" />
        <polygon points={head} fill="#ffd36b" stroke="#17100b" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <div className="motion-only absolute inset-0">
        {tokens.map((i) => (
          <div
            key={i}
            className="absolute top-[700px] left-[490px] flex h-[40px] w-[40px] items-center justify-center rounded-full border-[4px] border-[#17100b] bg-[#ffd36b] font-sign text-[22px] text-[#17100b] shadow-[2px_2px_0_#17100b] animate-fly-token"
            style={{
              '--mx': `calc(${mid.mx} + ${(i % 3 - 1) * 26}px)`,
              '--my': `calc(${mid.my} + ${(i % 2) * -28}px)`,
              '--tx': dest.tx,
              '--ty': dest.ty,
              animationDelay: `${i * 0.08}s`,
            }}
          >
            ★
          </div>
        ))}
      </div>
    </div>
  )
}

export function ClassicBoard({ view: v, fx, at, muted }) {
  const bank = useCountUp(v.bank, 500)
  const isAward = v.phase === 'award' && Boolean(v.award)
  const roundKey = `${v.round}-${v.tiebreak}`
  return (
    <>
      {v.families.map((f, i) => (
        <FamilyHouse key={i} family={f} side={i} active={activePlayer(v, i)} badge={badgeFor(v, i)}
          hopping={(isAward && v.award.family === i) || (v.phase === 'steal' && v.stealing === i)}
          winner={isAward && v.award.family === i}
          dimmed={isAward && v.award.family !== i}
          awardPoints={isAward && v.award.family === i ? v.award.points : null} />
      ))}
      {v.question && (
        <Banner key={roundKey} className="top-[62px] left-[256px] h-[136px] w-[1088px] animate-unroll px-16">
          <div key={`${v.question}-${v.questionEn ?? ''}`} className="animate-pop">
            <h1 className="leading-[1.02] font-extrabold text-balance"
              style={{ fontSize: v.questionEn ? (v.question.length > 62 ? 34 : 40) : (v.question.length > 62 ? 44 : 52) }}>
              {v.question}
            </h1>
            {v.questionEn && (
              <p className="mt-1 text-[24px] leading-tight font-bold text-[#ffd36b] text-balance">{v.questionEn}</p>
            )}
          </div>
        </Banner>
      )}
      <Plywood className="absolute! top-[212px] left-[278px] h-[440px] w-[1044px]">
        {v.phase === 'intro' ? (
          <div className="flex h-full animate-drop flex-col items-center justify-center text-center">
            <div className="font-sign text-[150px] leading-[1.15] text-tomato [text-shadow:5px_5px_0_#17100b]">{v.tiebreak ? 'Tie-breaker' : `Round ${v.round + 1}`}</div>
            <div className="mt-2 bg-[#17100b] px-8 py-2 text-[46px] font-extrabold text-[#ffd36b]">{v.tiebreak ? 'Top answer wins the game' : WORTH[v.multiplier]}</div>
          </div>
        ) : <Signs key={roundKey} answers={v.answers} />}
      </Plywood>
      <Table status={statusLine(v)}>
        {v.tiebreak ? <span /> : <div className={isAward ? 'shimmer-sweep' : ''}><Till label={v.multiplier > 1 ? `Bank, pays x${v.multiplier}` : 'Bank'} value={bank} /></div>}
        {!v.tiebreak && <Strikes count={v.strikes} />}
        <div className="w-[160px] text-right">{v.clock && <Clock clock={v.clock} at={at} size={142} muted={muted} />}</div>
      </Table>
      {v.phase === 'steal' && (
        <div className="pointer-events-none absolute inset-x-0 top-[186px] z-20 flex justify-center">
          <div className="animate-stamp border-[6px] border-[#17100b] bg-tomato px-8 py-1 font-sign text-[44px] leading-tight text-[#ffd36b] shadow-[6px_6px_0_#17100b]">
            Steal Chance!
          </div>
        </div>
      )}
      {isAward && (
        <>
          <PointsTransfer key={`pt-${roundKey}-${v.award.family}-${v.award.points}`} side={v.award.family} />
          <RoundWinnerBanner key={`rw-${roundKey}-${v.award.family}-${v.award.points}`} family={v.families[v.award.family]} points={v.award.points} how={v.award.how} side={v.award.family} />
        </>
      )}
      {fx.type === 'strike' && <Splat key={fx.id} size={560} className="splat-once absolute top-[130px] left-[520px] animate-splat" />}
    </>
  )
}

import { Banner, Plywood, Table } from '../art/Scenery.jsx'
import { Person } from '../art/Person.jsx'
import { Clock } from '../components/Clock.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'

const LETTERS = ['A', 'B', 'C', 'D']
const LIFELINE_META = [
  ['fifty', '50:50'],
  ['phone', 'Phone'],
  ['audience', 'Crowd'],
  ['switchQ', 'Switch'],
]

const optionFont = (text) => {
  const len = text?.length ?? 0
  if (len <= 16) return 38
  if (len <= 28) return 32
  if (len <= 44) return 26
  return 22
}

const tillFont = (text) => {
  const len = text?.length ?? 0
  if (len <= 7) return 54
  if (len <= 10) return 42
  if (len <= 14) return 34
  return 26
}

function statusLine(v) {
  const target = formatRung(v.ladder[v.rung], v.currency)
  switch (v.phase) {
    case 'intro': return `${v.player.name}, playing for ${target}`
    case 'question':
      if (v.phoneClock?.running) return 'Phone a friend!'
      if (v.shownOptions < 4) return `Question ${v.rung + 1} for ${target}`
      return `${v.player.name}, what is your answer?`
    case 'locked': return `Final answer: ${LETTERS[v.selected]}?`
    case 'result':
      if (v.lastOutcome === 'correct') {
        return v.ladder[v.rung]?.safe
          ? `Safe Haven reached! ${target}`
          : `Correct! Banked ${target}`
      }
      return `Tough break! Drops to ${formatRung(v.payout, v.currency)}`
    case 'walked': return `Walked away with ${formatRung(v.payout, v.currency)}`
    default: return ''
  }
}

function PrizeLadder({ ladder, rung, cleared, currency }) {
  const n = ladder.length
  const rowH = Math.floor(Math.min(54, 706 / n))
  const font = n >= 14 ? 22 : n >= 11 ? 25 : 28
  return (
    <aside
      aria-label="Prize ladder"
      className="absolute top-[62px] right-[18px] flex h-[796px] w-[300px] flex-col border-[7px] border-[#6f4826] bg-night shadow-[0_0_0_5px_#17100b,10px_12px_0_5px_#0d1f28]"
    >
      <div className="border-b-[5px] border-[#17100b] bg-bark py-2 text-center font-sign text-[30px] leading-none text-[#ffd36b]">
        Prize Ladder
      </div>
      <ol className="flex flex-1 flex-col-reverse justify-center gap-[3px] px-2.5 py-2">
        {ladder.map((r, i) => {
          const active = i === rung
          const done = i < cleared
          const safe = r.safe
          const text = formatRung(r, currency)
          let cls = 'bg-[#1f4656] text-chalk border-[#0d1f28]'
          if (done) cls = 'bg-bottle text-chalk border-[#17100b]'
          if (safe && !active) cls = done
            ? 'bg-[#28684e] text-[#ffd36b] border-[#ffd36b]'
            : 'bg-[#5d4316] text-[#ffd36b] border-[#e6a91f]'
          if (active) cls = 'bg-mustard text-[#17100b] border-[#17100b] scale-[1.03] shadow-[0_3px_0_#17100b]'
          return (
            <li
              key={i}
              style={{ height: rowH }}
              className={`flex items-center gap-2 rounded-[2px] border-[3px] px-2.5 font-extrabold transition-transform ${cls}`}
            >
              <span className="w-7 text-right text-[18px] opacity-80 tabular-nums">{i + 1}</span>
              <span className="w-5 text-center text-[18px]" aria-hidden="true">
                {active ? '▸' : done ? '✓' : safe ? '★' : ''}
              </span>
              <span className="min-w-0 flex-1 truncate text-right leading-none tabular-nums" style={{ fontSize: text.length > 12 ? font - 5 : font }}>
                {text}
              </span>
            </li>
          )
        })}
      </ol>
    </aside>
  )
}

function OptionPlaque({ i, opt, selected, correct, revealed }) {
  if (!opt) {
    return (
      <div className="relative flex items-center border-[6px] border-[#17100b] bg-[#8a5c30] px-6 shadow-[0_6px_0_#17100b]">
        <span className="absolute inset-[7px] border-[3px] border-[#6f4826]" />
        <span className="relative font-sign text-[52px] text-[#6f4826]">{LETTERS[i]}</span>
      </div>
    )
  }

  const isCorrect = revealed && correct === i
  const isWrongPick = revealed && selected === i && correct !== i
  const isSelected = !revealed && selected === i

  let surface = 'bg-chalk text-bark'
  let badge = 'bg-bark text-[#ffd36b]'
  if (isSelected) {
    surface = 'bg-mustard text-[#17100b] animate-pop'
    badge = 'bg-[#17100b] text-[#ffd36b]'
  }
  if (isCorrect) {
    surface = 'bg-bottle text-chalk animate-pop'
    badge = 'bg-[#ffd36b] text-[#17100b]'
  }
  if (isWrongPick) {
    surface = 'bg-tomato text-chalk'
    badge = 'bg-[#17100b] text-chalk'
  }
  if (opt.eliminated && !isCorrect) {
    surface = 'bg-[#b98a50]/65 text-bark/40'
    badge = 'bg-bark/40 text-chalk/60'
  }

  return (
    <div className={`relative flex items-center gap-4 border-[6px] border-[#17100b] px-4 py-3 shadow-[0_6px_0_#17100b] transition-colors ${surface}`}>
      <span className="pointer-events-none absolute inset-[6px] border-[3px] border-current opacity-25" />
      <span className={`relative flex h-[62px] w-[62px] shrink-0 items-center justify-center border-[4px] border-[#17100b] font-sign text-[38px] leading-none ${badge}`}>
        {LETTERS[i]}
      </span>
      <span
        className={`relative min-w-0 flex-1 leading-[1.06] font-extrabold text-balance wrap-anywhere ${opt.eliminated && !isCorrect ? 'line-through decoration-tomato decoration-4' : ''}`}
        style={{ fontSize: optionFont(opt.text) }}
      >
        {opt.text}
      </span>
      {isCorrect && <span className="relative shrink-0 font-sign text-[38px] text-[#ffd36b]" aria-label="Correct">✓</span>}
      {isWrongPick && <span className="relative shrink-0 font-sign text-[38px]" aria-label="Wrong">✕</span>}
    </div>
  )
}

function AudienceChart({ percents, eliminated }) {
  return (
    <div className="absolute right-[26px] bottom-[22px] left-[26px] z-20 animate-pop border-[6px] border-[#17100b] bg-chalk px-6 py-4 shadow-[8px_8px_0_#17100b]">
      <div className="mb-3 flex items-center justify-between border-b-[4px] border-[#17100b] pb-1">
        <span className="font-sign text-[30px] leading-none text-bottle">Ask the Crowd</span>
        <span className="text-[22px] font-extrabold text-bark/70">Vote totals</span>
      </div>
      <div className="grid h-[190px] grid-cols-4 gap-6 pt-3">
        {percents.map((pct, i) => {
          const out = eliminated[i]
          return (
            <div key={i} className={`flex flex-col items-center ${out ? 'opacity-35' : ''}`}>
              <div className="text-[26px] leading-none font-extrabold tabular-nums">{out ? '—' : `${pct}%`}</div>
              <div className="mt-1 flex w-full flex-1 items-end justify-center border-b-[4px] border-[#17100b] bg-[#e6dcc4] px-2">
                <div
                  className="w-full border-x-[4px] border-t-[4px] border-[#17100b] bg-tomato transition-[height] duration-500"
                  style={{ height: `${out ? 0 : Math.max(pct, pct > 0 ? 4 : 0)}%`, background: i % 2 ? '#2b5c8a' : '#c8331f' }}
                />
              </div>
              <div className="mt-1 font-sign text-[28px] leading-none">{LETTERS[i]}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function LifelineStrip({ lifelines }) {
  return (
    <div className="mb-2 flex items-center gap-2.5" aria-label="Lifelines">
      {LIFELINE_META.filter(([key]) => lifelines[key]?.enabled).map(([key, label]) => {
        const used = lifelines[key].used
        return (
          <div
            key={key}
            className={`relative flex h-[68px] min-w-[92px] items-center justify-center rounded-full border-[5px] border-[#17100b] px-3 text-center text-[22px] leading-none font-extrabold shadow-[0_4px_0_#17100b] ${
              used ? 'bg-[#6d7478] text-chalk/70 line-through decoration-tomato decoration-[5px]' : 'bg-mustard text-[#17100b]'
            }`}
          >
            {label}
          </div>
        )
      })}
    </div>
  )
}

function BankTill({ payout, safe, currency }) {
  const main = formatRung(payout, currency)
  const safeText = formatRung(safe, currency)
  return (
    <div className="w-[244px] border-[5px] border-[#17100b] bg-mustard p-[6px] text-center">
      <div className="flex items-center justify-between px-1 text-[18px] leading-[22px] font-extrabold">
        <span>Banked</span>
        {(safe.amount > 0 || safe.label) && <span className="truncate pl-2 text-bottle">Safe: {safeText}</span>}
      </div>
      <div
        className="flex h-[84px] items-center justify-center truncate bg-[#17100b] px-2 font-sign leading-none text-[#ffd36b] tabular-nums"
        style={{ fontSize: tillFont(main) }}
      >
        {main}
      </div>
    </div>
  )
}

function Finale({ view: v }) {
  const { hex, ink } = paint(v.player.color)
  const prize = formatRung(v.payout, v.currency)
  const headline = v.won
    ? 'wins the top prize!'
    : v.payout.amount > 0 || v.payout.label
      ? 'takes home'
      : 'gave it a shot!'
  return (
    <>
      <Banner fill={hex} className={`top-[84px] left-[170px] h-[410px] w-[1260px] animate-unroll`} >
        <div className="px-14" style={{ color: ink }}>
          <div className="font-sign leading-tight" style={{ fontSize: Math.min(126, 1300 / Math.max(6, v.player.name.length)) }}>
            {v.player.name}
          </div>
          <div className="text-[48px] leading-tight font-extrabold">{headline}</div>
          {(v.won || v.payout.amount > 0 || v.payout.label) && (
            <div className="mt-3 inline-block border-[6px] border-[#17100b] bg-[#17100b] px-8 py-2 font-sign leading-none text-[#ffd36b]" style={{ fontSize: Math.min(92, 1100 / Math.max(6, prize.length)) }}>
              {prize}
            </div>
          )}
        </div>
      </Banner>
      <div className="absolute bottom-[44px] left-0 flex w-full flex-col items-center">
        <Person seed={v.player.seed} size={160} hop={v.won || v.payout.amount > 0 || Boolean(v.payout.label)} />
        <div className="relative min-w-[260px] border-[5px] border-[#17100b] bg-[#8a5c30] px-6 text-center text-[34px] leading-[58px] font-extrabold text-chalk">
          {v.player.name}
        </div>
      </div>
    </>
  )
}

export function MillionaireBoard({ view: v, at, muted }) {
  if (v.phase === 'over') return <Finale view={v} />
  const activeRung = v.ladder[v.rung]
  const revealed = v.correct !== null
  const activeClock = v.phoneClock ?? v.clock
  const clockLabel = v.phoneClock ? 'Phone' : null

  return (
    <>
      <FamilyHouse
        side={0}
        score={false}
        seeds={[v.player.seed]}
        family={{ name: v.player.name, color: v.player.color, players: [v.player.name] }}
        active={0}
        hopping={v.lastOutcome === 'correct'}
      />
      <Banner key={v.phase === 'intro' ? 'intro' : v.question} className="top-[62px] left-[256px] h-[136px] w-[1006px] animate-unroll px-14">
        {v.phase === 'intro' ? (
          <div className="font-sign text-[54px] leading-none text-[#ffd36b] [text-shadow:4px_4px_0_#17100b]">
            Who Wants to Be a Millionaire
          </div>
        ) : (
          <h1 className="leading-[1.04] font-extrabold text-balance" style={{ fontSize: (v.question?.length ?? 0) > 85 ? 34 : (v.question?.length ?? 0) > 60 ? 40 : 48 }}>
            {v.question}
          </h1>
        )}
      </Banner>

      <Plywood className="absolute! top-[212px] left-[272px] h-[438px] w-[976px]">
        {v.phase === 'intro' ? (
          <div className="flex h-full animate-drop flex-col items-center justify-center px-8 text-center">
            <div className="font-sign text-[110px] leading-[1.05] text-tomato [text-shadow:5px_5px_0_#17100b]">
              Question {v.rung + 1}
            </div>
            <div className="mt-4 border-[6px] border-[#17100b] bg-[#17100b] px-8 py-3 text-[52px] leading-none font-extrabold text-[#ffd36b] tabular-nums">
              For {formatRung(activeRung, v.currency)}
            </div>
            {activeRung?.safe && (
              <div className="mt-4 border-[4px] border-[#17100b] bg-bottle px-5 py-1 text-[28px] font-extrabold text-chalk">
                ★ Safe Haven Question
              </div>
            )}
          </div>
        ) : (
          <div className="relative grid h-full grid-cols-2 grid-rows-2 gap-5 p-6">
            {v.options.map((opt, i) => (
              <OptionPlaque
                key={i}
                i={i}
                opt={opt}
                selected={v.selected}
                correct={v.correct}
                revealed={revealed}
              />
            ))}
            {v.audience && (
              <AudienceChart
                percents={v.audience}
                eliminated={v.options.map((o) => Boolean(o?.eliminated))}
              />
            )}
          </div>
        )}
      </Plywood>

      <PrizeLadder ladder={v.ladder} rung={v.rung} cleared={v.cleared} currency={v.currency} />

      <Table status={statusLine(v)}>
        <BankTill payout={v.currentPayout} safe={v.safePayout} currency={v.currency} />
        <LifelineStrip lifelines={v.lifelines} />
        <div className="flex w-[144px] flex-col items-center">
          {activeClock && (
            <>
              {clockLabel && <span className="mb-0.5 rounded bg-[#17100b] px-2 text-[16px] font-extrabold text-[#ffd36b]">{clockLabel}</span>}
              <Clock clock={activeClock} at={at} size={clockLabel ? 112 : 132} muted={muted} />
            </>
          )}
        </div>
      </Table>
    </>
  )
}

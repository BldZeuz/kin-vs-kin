import { Enter } from '../components/Enter.jsx'
import { Person } from '../art/Person.jsx'
import { BriefcaseIcon, RotaryPhone } from '../art/Vault.jsx'
import { paint } from '../components/palette.js'
import { formatRung } from '../game/ladder.js'
import { RankGrid } from './Crowd.jsx'

const fit = (text, steps) => steps.find(([max]) => (text?.length ?? 0) <= max)[1]
const isPrize = (p) => p && (p.amount > 0 || Boolean(p.label))

function statusLine(v) {
  switch (v.phase) {
    case 'pick_own': return `${v.player.name}, pick your lucky briefcase!`
    case 'pick_open':
      if (v.toOpen === 0) return 'Round done! Waiting for the Banker…'
      return `Round ${v.round + 1}: open ${v.toOpen} more ${v.toOpen === 1 ? 'case' : 'cases'}`
    case 'banker_ring': return 'The Banker is calling!'
    case 'offer': return v.offer?.swapOffered ? 'Deal, No Deal, or Swap?' : 'Deal or No Deal?'
    case 'dealt_playout': return `Deal locked: ${formatRung(v.payout, v.currency)}`
    case 'final_choice': return `Keep #${v.playerCase} or swap for #${v.otherCaseNum}?`
    case 'reveal_own': return `Time to open briefcase #${v.playerCase}!`
    case 'over': return `${v.player.name} takes home ${formatRung(v.payout, v.currency)}`
    default: return ''
  }
}

function PrizeColumn({ items, currency, side }) {
  const n = items.length
  const rowH = Math.floor(Math.min(72, (790 - (n - 1) * 5) / Math.max(1, n)))
  const baseFont = n >= 12 ? 24 : n >= 9 ? 28 : 34
  return (
    <aside
      aria-label={side === 'left' ? 'Low prizes' : 'High prizes'}
      className={`absolute top-[56px] ${side === 'left' ? 'left-[22px]' : 'right-[22px]'} flex h-[816px] w-[264px] flex-col justify-center gap-[5px]`}
    >
      {items.map((p) => {
        const text = formatRung(p, currency)
        const baseColor = side === 'left'
          ? 'bg-blue text-chalk border-[#17100b]'
          : p.top
            ? 'shimmer-sweep bg-tomato text-chalk border-[#17100b]'
            : 'bg-mustard text-[#17100b] border-[#17100b]'
        return (
          <div
            key={p.id}
            style={{ height: rowH }}
            className={`flex items-center justify-center border-[4px] px-2.5 text-center font-extrabold leading-none transition-all duration-500 ${
              p.opened
                ? 'border-[#3e2a4d] bg-[#191021] text-chalk/30 line-through decoration-tomato decoration-[3px]'
                : `${baseColor} shadow-[0_4px_0_#17100b]`
            }`}
          >
            <span
              className="w-full truncate tabular-nums"
              style={{ fontSize: text.length > 13 ? baseFont - 7 : text.length > 10 ? baseFont - 4 : baseFont }}
            >
              {text}
            </span>
          </div>
        )
      })}
    </aside>
  )
}

function CaseGrid({ v }) {
  const n = v.cases.length
  const cols = n <= 16 ? 4 : n <= 20 ? 5 : n <= 24 ? 6 : 7
  const rows = Math.ceil(n / cols)
  const hasReveal = Boolean(v.lastReveal) && v.phase !== 'pick_own'
  const availH = hasReveal ? 386 : 476
  const cellH = Math.floor(Math.min(118, (availH - (rows - 1) * 12) / rows))

  return (
    <div className="flex h-full flex-col justify-between p-5">
      <Enter move={v.cases.some((c) => c.state === 'opened') ? 'still' : 'deal'}
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {v.cases.map((c) => {
          const isPlayer = c.state === 'player'
          const isSel = c.state === 'selected'
          const isOpen = c.state === 'opened'
          const revealText = isOpen ? formatRung(c, v.currency) : null

          if (isOpen) {
            return (
              <div
                key={c.num}
                style={{ height: cellH }}
                className="flex flex-col items-center justify-center border-[4px] border-[#4d2e60] bg-[#191021] px-2 text-center"
              >
                <span className="text-[16px] leading-none font-bold text-chalk/45">#{c.num}</span>
                <span
                  className="mt-1 w-full truncate font-extrabold leading-tight text-chalk/75 tabular-nums"
                  style={{ fontSize: fit(revealText, [[7, 26], [11, 21], [999, 17]]) }}
                >
                  {revealText}
                </span>
              </div>
            )
          }

          return (
            <div
              key={c.num}
              style={{ height: cellH }}
              className={`relative flex flex-col items-center justify-center border-[5px] border-[#17100b] shadow-[0_5px_0_#17100b] transition-transform ${
                isPlayer
                  ? 'bg-plum text-[#ffd36b]'
                  : isSel
                    ? 'scale-[1.06] animate-pulse-glow bg-[#ffd36b] text-[#17100b]'
                    : 'bg-mustard text-[#17100b]'
              }`}
            >
              {/* briefcase handle */}
              <span className="absolute -top-[9px] left-1/2 h-[10px] w-[36%] -translate-x-1/2 rounded-t-[6px] border-x-[4px] border-t-[4px] border-[#17100b] bg-transparent" />
              <span className="font-sign leading-none" style={{ fontSize: cellH >= 96 ? 48 : 38 }}>
                {c.num}
              </span>
              {isPlayer && (
                <span className="mt-0.5 rounded bg-[#17100b] px-2 text-[14px] font-extrabold tracking-wide text-[#ffd36b] uppercase">
                  Yours
                </span>
              )}
            </div>
          )
        })}
      </Enter>

      {hasReveal && (
        <div
          key={`${v.lastReveal.num}-${v.lastReveal.amount}`}
          className={`mt-3 flex animate-stamp items-center justify-center gap-4 border-[5px] border-[#17100b] px-6 py-2 text-center shadow-[0_5px_0_#17100b] ${
            v.lastReveal.high ? 'bg-tomato text-chalk' : 'bg-bottle text-chalk'
          }`}
        >
          <span className="text-[28px] font-extrabold">
            {v.lastReveal.high ? 'Ouch!' : 'Nice!'} Case #{v.lastReveal.num} held
          </span>
          <span className="font-sign text-[44px] leading-none text-[#ffd36b] tabular-nums">
            {formatRung(v.lastReveal, v.currency)}
          </span>
        </div>
      )}
    </div>
  )
}

function BankerRing({ v }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-8 text-center">
      <RotaryPhone size={185} ringing />
      <div className="font-sign text-[66px] leading-none text-[#ffd36b] [text-shadow:5px_5px_0_#17100b]">
        Banker is calling…
      </div>
      {v.lastReveal && (
        <div className="border-[4px] border-[#17100b] bg-chalk px-6 py-1.5 text-[28px] font-extrabold text-[#17100b]">
          Last opened: #{v.lastReveal.num} ({formatRung(v.lastReveal, v.currency)})
        </div>
      )}
    </div>
  )
}

function OfferCard({ v }) {
  const offerText = formatRung(v.offer, v.currency)
  return (
    <div className="flex h-full animate-drop flex-col items-center justify-center px-8 text-center">
      <div className="text-[30px] font-extrabold tracking-wide text-[#ffd36b] uppercase">The Banker offers</div>
      <div
        className="shimmer-sweep mt-3 animate-stamp border-[6px] border-[#17100b] bg-mustard px-10 py-3 font-sign leading-none text-[#17100b] shadow-[8px_8px_0_#17100b] tabular-nums"
        style={{ fontSize: fit(offerText, [[8, 108], [13, 82], [20, 62], [999, 46]]) }}
      >
        {offerText}
      </div>
      {v.offer.swapOffered && (
        <div className="mt-3 border-[4px] border-[#17100b] bg-bottle px-5 py-1 text-[26px] font-extrabold text-chalk">
          Swap offer available!
        </div>
      )}
      {v.offer.note && (
        <p className="mt-4 max-w-[780px] border-[4px] border-[#17100b] bg-chalk px-6 py-2 text-[28px] leading-tight font-extrabold text-[#17100b] text-balance">
          &ldquo;{v.offer.note}&rdquo;
        </p>
      )}
      {v.offerHistory.length > 0 && (
        <div className="mt-5 flex flex-wrap justify-center gap-2 text-[20px] font-bold text-chalk/85">
          <span className="opacity-70">Previous:</span>
          {v.offerHistory.slice(-5).map((h, i) => (
            <span key={i} className="border-2 border-[#17100b] bg-[#191021] px-2.5 py-0.5 tabular-nums">
              {formatRung(h, v.currency)}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function FinalChoice({ v }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-8 text-center">
      <div className="font-sign text-[58px] leading-none text-[#ffd36b] [text-shadow:4px_4px_0_#17100b]">
        Two Briefcases Left!
      </div>
      <div className="flex items-center gap-12">
        <div className="flex flex-col items-center">
          <BriefcaseIcon num={v.playerCase} look="player" size={190} />
          <span className="mt-2 border-[4px] border-[#17100b] bg-plum px-5 py-1 text-[26px] font-extrabold text-chalk">
            Keep yours
          </span>
        </div>
        <span className="font-sign text-[52px] text-chalk">OR</span>
        <div className="flex flex-col items-center">
          <BriefcaseIcon num={v.otherCaseNum} look="selected" size={190} />
          <span className="mt-2 border-[4px] border-[#17100b] bg-mustard px-5 py-1 text-[26px] font-extrabold text-[#17100b]">
            Swap for #{v.otherCaseNum}
          </span>
        </div>
      </div>
    </div>
  )
}

function RevealOwn({ v }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-8 text-center">
      <div className="text-[36px] font-extrabold text-chalk">
        {v.dealt ? 'Let’s see what was inside your case…' : 'The moment of truth!'}
      </div>
      <div className="animate-hop">
        <BriefcaseIcon num={v.playerCase} look="player" size={230} />
      </div>
      <div className="font-sign text-[50px] leading-none text-[#ffd36b]">
        Case #{v.playerCase}
      </div>
    </div>
  )
}

function Ending({ v }) {
  const prize = formatRung(v.payout, v.currency)
  const own = v.ownCase && formatRung(v.ownCase, v.currency)
  const goodDeal = v.dealt && v.ownCase && v.payout.amount >= v.ownCase.amount
  return (
    <div className="flex h-full animate-drop flex-col items-center justify-center px-8 text-center">
      <div className="font-sign leading-[1.08] text-[#ffd36b] [text-shadow:6px_6px_0_#17100b]" style={{ fontSize: fit(v.player.name, [[8, 92], [12, 74], [999, 58]]) }}>
        {v.player.name}
      </div>
      <div className="text-[36px] font-extrabold text-chalk">
        {v.dealt ? 'took the deal!' : isPrize(v.payout) ? 'takes home' : 'leaves empty-handed!'}
      </div>
      {isPrize(v.payout) && (
        <div
          className="mt-4 border-[6px] border-[#17100b] bg-mustard px-10 py-2 font-sign leading-none text-[#17100b] shadow-[8px_8px_0_#17100b] tabular-nums"
          style={{ fontSize: fit(prize, [[9, 86], [14, 62], [999, 44]]) }}
        >
          {prize}
        </div>
      )}
      {v.dealt && own && (
        <div className={`mt-5 border-[4px] border-[#17100b] px-6 py-2 text-[28px] font-extrabold text-chalk ${goodDeal ? 'bg-bottle' : 'bg-tomato'}`}>
          Inside case #{v.ownCase.num}: {own} — {goodDeal ? 'Great deal!' : 'What a twist!'}
        </div>
      )}
    </div>
  )
}

function Standings({ v }) {
  const { results, final, champions } = v.standings
  const order = v.contestants.map((_, i) => i).sort((a, b) =>
    Number(champions.includes(b)) - Number(champions.includes(a))
    || (results[b]?.payout.amount ?? -1) - (results[a]?.payout.amount ?? -1)
    || a - b,
  )
  const names = champions.map((i) => v.contestants[i].name)
  const title = !final ? 'Standings so far' : names.length > 2 ? 'It’s a tie!' : names.length ? `${names.join(' & ')} ${names.length > 1 ? 'tie' : 'wins'}!` : 'Finished!'
  return (
    <div className="flex h-full flex-col px-7 py-5">
      <h1 className="text-center font-sign leading-tight text-[#ffd36b] [text-shadow:5px_5px_0_#17100b]" style={{ fontSize: fit(title, [[16, 72], [24, 56], [999, 44]]) }}>
        {title}
      </h1>
      {order.length > 6 ? (
        <RankGrid className="mt-2" perColumn={10} items={order.map((i) => ({
          key: i, name: v.contestants[i].name, color: v.contestants[i].color, best: champions.includes(i), dim: !results[i],
          value: results[i] ? formatRung(results[i].payout, v.currency) : i === v.turn + 1 ? 'Up next' : 'Waiting',
        }))} />
      ) : <ol className="mt-3 flex flex-1 flex-col justify-center gap-2">
        {order.map((i) => {
          const x = results[i]
          const best = champions.includes(i)
          const { hex, ink } = paint(v.contestants[i].color)
          return (
            <li key={i} className={`flex h-[56px] items-center gap-4 border-[5px] border-[#17100b] pr-5 ${best ? 'bg-mustard text-[#17100b]' : 'bg-chalk text-[#17100b]'} ${x ? '' : 'opacity-60'}`}>
              <span className="flex h-full w-[250px] shrink-0 items-center truncate border-r-[5px] border-[#17100b] px-4 text-[28px] font-extrabold" style={{ background: hex, color: ink }}>
                {v.contestants[i].name}
              </span>
              <span className="truncate text-[24px] font-bold">
                {!x ? (i === v.turn + 1 ? 'Up next' : 'Waiting') : x.dealt ? `Dealt (case had ${formatRung(x.casePrize, v.currency)})` : x.swapped ? 'Swapped case' : 'Kept case'}
              </span>
              {x && <span className="ml-auto text-[34px] font-extrabold tabular-nums">{formatRung(x.payout, v.currency)}</span>}
            </li>
          )
        })}
      </ol>}
    </div>
  )
}

export function DealBoard({ view: v }) {
  const sorted = [...v.board].sort((a, b) => a.amount - b.amount || a.id - b.id)
  const half = Math.floor(sorted.length / 2)
  const topId = sorted.at(-1)?.id
  const lowItems = sorted.slice(0, half)
  const highItems = sorted.slice(half).map((p) => ({ ...p, top: p.id === topId }))
  const { hex, ink } = paint(v.player.color)
  const phoneLit = v.phase === 'banker_ring' || v.phase === 'offer'
  const lastOffer = v.offerHistory.at(-1)

  return (
    <>
      <PrizeColumn items={lowItems} currency={v.currency} side="left" />
      <PrizeColumn items={highItems} currency={v.currency} side="right" />

      {/* Top Marquee Header */}
      <header className="absolute top-[48px] left-[304px] flex h-[108px] w-[992px] items-center justify-between border-[6px] border-[#17100b] bg-plum px-7 shadow-[0_6px_0_#17100b]">
        <div className="min-w-0">
          <div className="font-sign text-[44px] leading-none text-[#ffd36b] [text-shadow:3px_3px_0_#17100b]">
            Briefcase Negotiation
          </div>
          <div className="mt-1 truncate text-[26px] leading-none font-extrabold text-chalk" role="status">
            {statusLine(v)}
          </div>
        </div>
        <div className="shrink-0">
          <RotaryPhone size={86} ringing={phoneLit} />
        </div>
      </header>

      {/* Center Stage Panel */}
      <main className="absolute top-[170px] left-[304px] h-[520px] w-[992px] overflow-hidden border-[6px] border-[#17100b] bg-[#2a1a35] shadow-[0_8px_0_#17100b]">
        {v.phase === 'standings' ? <Standings v={v} />
          : v.phase === 'over' ? <Ending v={v} />
            : v.phase === 'banker_ring' ? <BankerRing v={v} />
              : v.phase === 'offer' ? <OfferCard v={v} />
                : v.phase === 'final_choice' ? <FinalChoice v={v} />
                  : v.phase === 'reveal_own' ? <RevealOwn v={v} />
                    : <CaseGrid v={v} />}
      </main>

      {/* Bottom Contestant Podium */}
      <footer className="absolute top-[704px] left-[304px] flex h-[168px] w-[992px] items-center justify-between gap-6 border-[6px] border-[#17100b] bg-[#5c3621] px-6 shadow-[0_8px_0_#17100b]">
        <div className="flex items-end gap-4">
          <div className="-mb-[6px] shrink-0 overflow-hidden">
            <Person seed={v.player.seed} size={86} hop={v.celebrate || v.phase === 'over'} />
          </div>
          <div className="mb-3">
            <div className="max-w-[290px] truncate border-[4px] border-[#17100b] px-4 py-1 text-[32px] leading-tight font-extrabold" style={{ background: hex, color: ink }}>
              {v.player.name}
            </div>
            {v.contestants.length > 1 && (
              <div className="mt-1 text-[20px] font-bold text-chalk/85">
                Player {v.turn + 1} of {v.contestants.length}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-5">
          {v.dealt && (
            <div className="border-[4px] border-[#17100b] bg-bottle px-5 py-2 text-center text-chalk">
              <div className="text-[16px] leading-none font-bold uppercase">Deal Locked</div>
              <div className="mt-0.5 font-sign text-[34px] leading-none text-[#ffd36b] tabular-nums">
                {formatRung(v.payout, v.currency)}
              </div>
            </div>
          )}
          {!v.dealt && lastOffer && (
            <div className="border-[4px] border-[#17100b] bg-[#191021] px-4 py-2 text-center text-chalk">
              <div className="text-[15px] leading-none font-bold uppercase opacity-75">Last Offer</div>
              <div className="mt-0.5 text-[28px] leading-none font-extrabold text-[#ffd36b] tabular-nums">
                {formatRung(lastOffer, v.currency)}
              </div>
            </div>
          )}
          {v.playerCase !== null && (
            <div className="flex items-center gap-3 border-[4px] border-[#17100b] bg-plum px-4 py-1.5 text-chalk">
              <BriefcaseIcon num={v.playerCase} look="player" size={76} />
              <div className="text-left">
                <div className="text-[16px] leading-none font-bold uppercase text-[#ffd36b]">Your Case</div>
                <div className="font-sign text-[38px] leading-tight">#{v.playerCase}</div>
              </div>
            </div>
          )}
        </div>
      </footer>
    </>
  )
}

import { animate, createTimeline } from 'animejs'
import { BriefcaseIcon, DealButton, RotaryPhone } from '../art/Vault.jsx'
import { Person } from '../art/Person.jsx'
import { Enter } from '../components/Enter.jsx'
import { useEnter, useFleeting } from '../components/motion.js'
import { paint } from '../components/palette.js'
import { fit, Pill } from '../components/Show.jsx'
import { formatRung } from '../game/ladder.js'
import { RankGrid } from './Crowd.jsx'

const GOLD = '#ffcf5a'
const isPrize = (p) => p && (p.amount > 0 || Boolean(p.label))
const glass = 'rounded-[20px] border-[5px] border-[#ffcf5a] bg-[#1b0a16]/92'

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

// The money boards. A prize goes dark when its case is opened.
const BAR = { left: 'linear-gradient(#6db4ff, #1c4fc0 55%, #12348a)', right: 'linear-gradient(#ff8f5a, #d42a22 55%, #8f1218)', top: 'linear-gradient(#ffeeb0, #f5b32c 55%, #c1740d)' }
function PrizeColumn({ items, currency, side }) {
  const n = items.length
  const rowH = Math.min(66, 690 / Math.max(1, n) - 8)
  const base = Math.min(36, rowH * 0.66)
  return (
    <aside aria-label={side === 'left' ? 'Low prizes' : 'High prizes'}
      className={`absolute top-[22px] ${side === 'left' ? 'left-[20px]' : 'right-[20px]'} flex w-[262px] flex-col gap-[8px] rounded-[16px] border-[5px] border-[#d9c08a] bg-[#0f060d] p-[10px]`}>
      {items.map((p) => {
        const text = formatRung(p, currency)
        return (
          <div key={p.id} className="relative overflow-hidden rounded-[7px]" style={{ height: rowH }}>
            <div className="absolute inset-0 bg-[#2a1822]" />
            <div className={`absolute inset-0 transition-all duration-700 ${p.opened ? 'scale-x-0 opacity-0' : ''}`} style={{ background: p.top ? BAR.top : BAR[side], transformOrigin: side }} />
            <div className={`relative flex h-full items-center justify-center px-2 leading-none font-extrabold whitespace-nowrap tabular-nums transition-colors duration-700 ${p.opened ? 'text-white/25' : p.top ? 'text-[#2a1200]' : 'text-white'}`}
              style={{ fontSize: Math.min(base, 225 / (Math.max(5, text.length) * 0.5)) }}>{text}</div>
          </div>
        )
      })}
    </aside>
  )
}

function Cases({ v }) {
  const n = v.cases.length
  const rows = n <= 12 ? 2 : n <= 21 ? 3 : 4
  const cols = Math.ceil(n / rows)
  const size = Math.min(180, 980 / cols - 14, (540 / rows - 24) / 0.767)
  return (
    <Enter move={v.cases.some((c) => c.state === 'opened') ? 'still' : 'deal'} className="absolute top-[88px] left-[300px] flex h-[572px] w-[1000px] flex-col justify-evenly">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex justify-center gap-[14px] border-b-[12px] border-[#7a2a1f] pb-[3px] shadow-[0_4px_0_#ffcf5a]">
          {v.cases.slice(r * cols, (r + 1) * cols).map((c) => {
            const text = c.state === 'opened' ? formatRung(c, v.currency) : ''
            return (
              <div key={c.num} className={`transition-transform duration-300 ${c.state === 'selected' ? '-translate-y-2 scale-110' : ''}`} aria-label={`Case ${c.num}${text && `, ${text}`}`}>
                {c.state === 'player'
                  ? <div className="grid place-items-center rounded-[10px] border-[3px] border-dashed border-[#ffcf5a]/70 text-center text-[24px] leading-tight font-extrabold text-[#ffcf5a]" style={{ width: size, height: size * 0.767 }}>#{c.num}<br />yours</div>
                  : (
                    <BriefcaseIcon num={c.num} size={size} look={c.state === 'opened' ? 'open' : c.state === 'selected' ? 'selected' : 'steel'}>
                      {text && <text x="60" y="66" textAnchor="middle" fontWeight="800" fontSize={Math.min(27, 100 / (Math.max(3, text.length) * 0.5))} fill="#fff" opacity=".75">{text}</text>}
                    </BriefcaseIcon>
                  )}
              </div>
            )
          })}
        </div>
      ))}
    </Enter>
  )
}

// The case swings open in the middle of the TV, then gets out of the way.
function Opened({ v }) {
  const r = v.lastReveal
  const text = formatRung(r, v.currency)
  const here = useFleeting(2600)
  const ref = useEnter((el) => createTimeline()
    .add(el, { scale: [0.3, 1], opacity: [0, 1], duration: 380, ease: 'outBack(1.3)' }, 0)
    .add(el.querySelector('[data-lid]'), { scaleY: [1, -0.72], duration: 460, ease: 'inOutQuad' }, 330)
    .add(el.querySelector('[data-money]'), { scale: [0.2, 1], opacity: [0, 1], duration: 380, ease: 'outBack(1.6)' }, 560)
    .add(el, { scale: 0.7, opacity: 0, duration: 260, ease: 'inQuad' }, 2300))
  return here && (
    <div ref={ref} className="absolute top-[150px] left-[540px] z-20 h-[430px] w-[520px]">
      <div className="absolute inset-[-70px] rounded-full" style={{ background: `radial-gradient(${r.high ? '#ff3b3bcc' : '#54e08acc'}, transparent 68%)` }} />
      <svg viewBox="0 0 520 430" className="absolute inset-0 overflow-visible" aria-hidden="true">
        <g data-lid="" style={{ transformOrigin: '260px 190px' }}><rect x="30" y="190" width="460" height="200" rx="22" fill="#c7d0da" stroke="#2a2630" strokeWidth="8" /><rect x="58" y="212" width="404" height="156" rx="12" fill="#3a1524" /></g>
        <rect x="20" y="190" width="480" height="214" rx="22" fill="#dfe6ee" stroke="#2a2630" strokeWidth="8" /><rect x="48" y="214" width="424" height="166" rx="12" fill="#3a1524" />
        <text x="260" y="164" textAnchor="middle" fontWeight="800" fontSize="46" fill="#fff">Case {r.num}</text>
      </svg>
      <div data-money="" className="absolute inset-x-[52px] top-[218px] grid h-[158px] place-items-center text-center leading-none font-extrabold whitespace-nowrap text-white tabular-nums" style={{ fontSize: Math.min(110, 400 / (Math.max(4, text.length) * 0.5)) }}>{text}</div>
    </div>
  )
}

const Panel = ({ children, className = '' }) => <div className={`absolute top-[96px] left-[320px] flex h-[540px] w-[960px] flex-col items-center justify-center px-8 text-center ${glass} ${className}`}>{children}</div>

const BankerRing = () => (
  <Enter move="zoom" className="absolute inset-0">
    <Panel><RotaryPhone size={250} ringing /><h1 className="mt-10 font-sign text-[76px] leading-none whitespace-nowrap text-[#ffcf5a]">The Banker is calling</h1></Panel>
  </Enter>
)

// The offer slams down one piece at a time.
function OfferCard({ v }) {
  const text = formatRung(v.offer, v.currency)
  const ref = useEnter((el) => animate(el, { scale: [2.6, 1], opacity: [0, 1], duration: 520, delay: 420, ease: 'outBack(1.2)' }))
  return (
    <Panel>
      <p className="text-[42px] leading-none font-extrabold text-white">The Banker&rsquo;s offer</p>
      <div ref={ref} className="my-6 w-full rounded-[14px] py-5 leading-none font-extrabold whitespace-nowrap text-[#2a1200] tabular-nums" style={{ background: BAR.top, fontSize: Math.min(v.offer.note ? 116 : 158, 860 / (Math.max(5, text.length) * 0.52)) }}>{text}</div>
      <div className="flex items-center gap-10 font-sign text-[70px] leading-none"><span className="text-[#54e08a]">Deal</span><DealButton lit size={130} /><span className="text-[#ff5a4d]">No Deal</span></div>
      {v.offer.swapOffered && <p className="mt-4 text-[32px] font-extrabold text-[#ffcf5a]">Or swap your case</p>}
      {v.offer.note && <p className="mt-4 max-w-[820px] text-[30px] leading-tight font-bold text-balance text-white">&ldquo;{v.offer.note}&rdquo;</p>}
    </Panel>
  )
}

const FinalChoice = ({ v }) => (
  <Panel>
    <h1 className="font-sign text-[68px] leading-none text-[#ffcf5a]">Two cases left!</h1>
    <Enter move="deal" className="mt-12 flex items-center gap-16">
      {[[v.playerCase, 'player', 'Keep yours'], [v.otherCaseNum, 'steel', 'Swap']].map(([num, look, label]) => (
        <div key={label}><BriefcaseIcon num={num} look={look} size={300} /><p className="mt-3 text-[44px] font-extrabold text-white">{label}</p></div>
      ))}
    </Enter>
  </Panel>
)

const RevealOwn = ({ v }) => (
  <Panel>
    <p className="text-[44px] font-extrabold text-white">{v.dealt ? 'What was in your case all along?' : 'The moment of truth!'}</p>
    <div className="mt-8 animate-heartbeat"><BriefcaseIcon num={v.playerCase} look="player" size={420} /></div>
  </Panel>
)

function Ending({ v }) {
  const prize = formatRung(v.payout, v.currency)
  const own = v.ownCase && formatRung(v.ownCase, v.currency)
  const good = v.dealt && v.ownCase && v.payout.amount >= v.ownCase.amount
  return (
    <Enter move="zoom" className="absolute inset-0">
      <Panel>
        <h1 className="font-sign leading-[1.08] text-white" style={{ fontSize: fit(v.player.name, [[8, 104], [12, 84], [999, 62]]) }}>{v.player.name}</h1>
        <p className="text-[42px] font-extrabold text-white">{v.dealt ? 'took the deal!' : isPrize(v.payout) ? 'takes home' : 'leaves empty-handed!'}</p>
        {isPrize(v.payout) && <div className="mt-5 w-full rounded-[14px] py-5 leading-none font-extrabold whitespace-nowrap text-[#2a1200] tabular-nums" style={{ background: BAR.top, fontSize: Math.min(140, 860 / (Math.max(5, prize.length) * 0.52)) }}>{prize}</div>}
        {v.dealt && own && <p className={`mt-6 rounded-full px-8 text-[34px] leading-[60px] font-extrabold ${good ? 'bg-[#54e08a] text-[#06210f]' : 'bg-[#d42a22] text-white'}`}>Case {v.ownCase.num} had {own}. {good ? 'Great deal!' : 'What a twist!'}</p>}
      </Panel>
    </Enter>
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
      <h1 className="text-center font-sign leading-tight text-[#ffcf5a]" style={{ fontSize: fit(title, [[16, 72], [24, 56], [999, 44]]) }}>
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
            <li key={i} className={`flex h-[56px] items-center gap-4 overflow-hidden rounded-[10px] pr-5 text-[#17100b] ${best ? 'bg-[#ffcf5a]' : 'bg-white'} ${x ? '' : 'opacity-60'}`}>
              <span className="flex h-full w-[250px] shrink-0 items-center truncate px-4 text-[28px] font-extrabold" style={{ background: hex, color: ink }}>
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

const Tag = ({ label, children }) => <div className="text-center leading-none font-extrabold text-white"><div className="text-[24px] text-[#ffcf5a]">{label}</div><div className="mt-2 text-[40px] whitespace-nowrap tabular-nums">{children}</div></div>

export function DealBoard({ view: v }) {
  const sorted = [...v.board].sort((a, b) => a.amount - b.amount || a.id - b.id)
  const half = Math.floor(sorted.length / 2)
  const topId = sorted.at(-1)?.id
  const { hex, ink } = paint(v.player.color)
  const lastOffer = v.offerHistory.at(-1)
  const cases = ['pick_own', 'pick_open', 'dealt_playout'].includes(v.phase)
  const status = statusLine(v)
  return (
    <>
      <PrizeColumn items={sorted.slice(0, half)} currency={v.currency} side="left" />
      <PrizeColumn items={sorted.slice(half).map((p) => ({ ...p, top: p.id === topId }))} currency={v.currency} side="right" />
      {v.phase === 'standings' ? <div className={`absolute top-[96px] left-[320px] h-[740px] w-[960px] ${glass}`}><Standings v={v} /></div>
        : v.phase === 'over' ? <Ending v={v} />
          : v.phase === 'banker_ring' ? <BankerRing />
            : v.phase === 'offer' ? <OfferCard key={`${v.offer.amount}${v.offer.label}`} v={v} />
              : v.phase === 'final_choice' ? <FinalChoice v={v} />
                : v.phase === 'reveal_own' ? <RevealOwn v={v} /> : <Cases v={v} />}
      {v.lastReveal && cases && v.phase !== 'pick_own' && <Opened key={v.lastReveal.num} v={v} />}
      {v.phase !== 'standings' && (
        <footer className="absolute top-[664px] left-[320px] flex h-[152px] w-[960px] items-center justify-between gap-6">
          <div className="flex items-end gap-4 self-end">
            <Person seed={v.player.seed} size={92} hop={v.celebrate} />
            <div className="mb-5"><div className="max-w-[270px] truncate rounded-[8px] px-5 text-[36px] leading-[50px] font-extrabold" style={{ background: hex, color: ink }}>{v.player.name}</div>
              {v.contestants.length > 1 && <div className="mt-1 text-[24px] font-bold text-white">Player {v.turn + 1} of {v.contestants.length}</div>}</div>
          </div>
          {v.dealt ? <Tag label="Deal made">{formatRung(v.payout, v.currency)}</Tag> : lastOffer && <Tag label="Last offer">{formatRung(lastOffer, v.currency)}</Tag>}
          <div className="flex items-center gap-6"><DealButton lit={v.phase === 'offer'} size={132} />{v.playerCase !== null && <BriefcaseIcon num={v.playerCase} look="player" size={172} />}</div>
        </footer>
      )}
      {status && v.phase !== 'standings' && <div className="absolute bottom-[14px] left-[310px] flex w-[980px] justify-center"><Pill style={{ background: GOLD, color: '#2a1200' }}>{status}</Pill></div>}
    </>
  )
}

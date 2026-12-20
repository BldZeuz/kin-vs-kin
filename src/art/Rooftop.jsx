import { Person } from './Person.jsx'
import { formatRung } from '../game/ladder.js'

const INK = '#17100b'
const LAMP = '#ffd36b'
const BRICK = '#8f3a26'

// Building geometry on the 1600x900 stage. The last rung is the rooftop sign.
export const TOWER = { left: 1196, width: 372, roof: 158 }
const floorHeight = (n) => Math.min(98, 728 / Math.max(1, n - 1))
export const floorTop = (i, n) => (i >= n - 1 ? 54 : TOWER.roof + floorHeight(n) * (n - 2 - i))

const SKYLINE = [[-20, 610, 130], [100, 540, 90], [190, 660, 140], [320, 580, 100], [410, 690, 120], [520, 600, 110], [640, 670, 150], [780, 560, 100], [870, 640, 130], [990, 590, 90], [1070, 680, 160], [1500, 620, 140]]

// High above the city, where Top of the Block is played.
export function Rooftop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <rect x="-3000" y="-3000" width="7600" height="7600" fill="#0f2a2c" />
      <circle cx="1112" cy="70" r="44" fill="#f3e3b5" /><circle cx="1098" cy="60" r="8" fill="#dcc88f" /><circle cx="1124" cy="84" r="11" fill="#dcc88f" />
      <g fill="#c9dcd6">{[[16, 300], [1090, 190], [1160, 320], [1586, 60], [1074, 420], [1588, 400]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r="3" className="animate-twinkle" style={{ animationDelay: `${-i * 0.55}s` }} />)}</g>
      <rect x="-3000" y="760" width="7600" height="3200" fill="#163b3c" />
      {SKYLINE.map(([x, y, w], b) => (
        <g key={x}>
          <path d={`M${x} ${y}h${w}V900h-${w}z`} fill={b % 2 ? '#1b4345' : '#163b3c'} />
          {Array.from({ length: 15 }, (_, i) => (
            <path key={i} d={`M${x + 16 + (i % 3) * ((w - 44) / 2)} ${y + 24 + Math.floor(i / 3) * 46}h12v18h-12z`} fill={(i * 5 + b * 3) % 7 < 3 ? '#e3b04b' : '#0f2a2c'} opacity=".8" />
          ))}
        </g>
      ))}
    </svg>
  )
}

const Windows = ({ lit, h }) => (
  <svg viewBox={`0 0 92 ${h}`} width="92" height={h} aria-hidden="true">
    {[0, 1, 2].map((i) => {
      const wh = Math.min(46, h - 18)
      return <path key={i} d={`M${6 + i * 29} ${(h - wh) / 2}h20v${wh}h-20z`} fill={lit ? LAMP : '#3b2417'} stroke={INK} strokeWidth="4" className="transition-[fill] duration-700" />
    })}
  </svg>
)

// Amounts stay on one line; a long prize name wraps onto two.
const prizeStyle = (text, max, h) => (text.length > 13
  ? { fontSize: Math.min(max * 0.8, (h - 8) / 2.1), lineHeight: 1.02, whiteSpace: 'normal', textWrap: 'balance' }
  : { fontSize: Math.min(max, 420 / Math.max(6, text.length)) })

// The prize ladder drawn as an apartment block. Without a ladder it is scenery.
export function Tower({ ladder, rung = null, cleared = 0, currency, party = false }) {
  const n = ladder?.length ?? 11
  const h = floorHeight(n)
  const ground = TOWER.roof + h * (n - 1)
  const top = ladder && formatRung(ladder[n - 1], currency)
  const onRoof = rung === n - 1
  return (
    <aside aria-label={ladder ? 'Prize floors' : undefined} aria-hidden={ladder ? undefined : true}>
      <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <path d={`M${TOWER.left} ${TOWER.roof}h${TOWER.width}V1800h-${TOWER.width}z`} fill={BRICK} stroke={INK} strokeWidth="6" />
        <g stroke={INK} strokeWidth="4" opacity=".3">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${TOWER.left + 12 + (i * 97) % 320} ${Math.max(ground + 20, 820) + (i % 4) * 22}h26`} />)}</g>
        <path d={`M${TOWER.left - 14} ${TOWER.roof - 16}h${TOWER.width + 28}v20h-${TOWER.width + 28}z`} fill="#e6a91f" stroke={INK} strokeWidth="5" />
        {/* water tank and party lights */}
        <path d="M1212 140V96M1262 140V96" stroke={INK} strokeWidth="7" /><path d="M1204 52h66v52h-66z" fill="#8a5c30" stroke={INK} strokeWidth="5" /><path d="M1198 54L1237 22L1276 54z" fill="#6f4826" stroke={INK} strokeWidth="5" />
        <path d="M1237 24Q1330 64 1420 28T1580 30" fill="none" stroke="#fbf5e6" strokeWidth="3" />
        {[1268, 1306, 1344, 1382, 1420, 1458, 1496, 1534, 1568].map((x, i) => <circle key={x} cx={x} cy={[42, 50, 51, 43, 34, 25, 22, 24, 30][i]} r="7" fill={['#ffd36b', '#e2583f', '#8fbfb4'][i % 3]} className="animate-twinkle" style={{ animationDelay: `${-i * 0.6}s` }} />)}
        {!ladder && Array.from({ length: 50 }, (_, i) => (
          <path key={i} d={`M${TOWER.left + 30 + (i % 5) * 66} ${TOWER.roof + 30 + Math.floor(i / 5) * 72}h42v46h-42z`} fill={(i * 7) % 5 < 2 ? LAMP : '#3b2417'} stroke={INK} strokeWidth="5" />
        ))}
        {party && <path d={`M${TOWER.left} ${TOWER.roof - 14}h${TOWER.width}`} stroke={LAMP} strokeWidth="6" />}
      </svg>
      {ladder && (
        <>
          <div className={`flex items-center justify-center border-[5px] border-[#17100b] px-2 text-center leading-none font-extrabold whitespace-nowrap transition-colors ${onRoof || cleared >= n ? 'shimmer-sweep bg-mustard text-[#17100b]' : 'bg-[#17100b] text-[#ffd36b]'}`}
            style={{ position: 'absolute', left: 1286, top: 62, width: 282, height: 80, ...prizeStyle(top, top.length > 13 ? 42 : 54, 72) }}>{top}</div>
          <ol>
            {ladder.slice(0, -1).map((r, i) => {
              const active = i === rung
              const done = i < cleared
              const text = formatRung(r, currency)
              return (
                <li key={i} aria-current={active || undefined} className={`absolute flex items-center border-b-4 border-[#17100b] transition-colors ${active ? 'bg-mustard text-[#17100b]' : 'text-chalk'}`}
                  style={{ left: TOWER.left + 3, width: TOWER.width - 6, top: floorTop(i, n), height: h }}>
                  <span className="w-[50px] text-center text-[26px] font-extrabold tabular-nums">{i + 1}</span>
                  <Windows lit={done || active} h={h - 4} />
                  <span className={`mr-4 ml-auto min-w-0 flex-1 text-right font-extrabold whitespace-nowrap tabular-nums ${done && !active ? 'text-[#ffd36b]' : ''}`} style={prizeStyle(text, 34, h)}>{text}</span>
                  {r.safe && (
                    <svg viewBox="0 0 394 20" className="absolute -bottom-[7px] -left-[14px] h-[20px] w-[394px]" role="img" aria-label="Safe floor">
                      <path d="M0 16h394" stroke={INK} strokeWidth="9" /><path d="M0 16h394" stroke={LAMP} strokeWidth="5" />
                      <path d="M62 3h94" stroke={LAMP} strokeWidth="5" />{[64, 79, 94, 109, 124, 139, 154].map((x) => <path key={x} d={`M${x} 3v13`} stroke={LAMP} strokeWidth="4" />)}
                    </svg>
                  )}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </aside>
  )
}

// The window washer's lift that carries the player up the building.
export function Lift({ player, rung, n, hop }) {
  const y = floorTop(rung, n) + (rung >= n - 1 ? 92 : floorHeight(n)) - 138
  return (
    <div className="absolute top-0 left-[1078px] w-[104px] transition-transform duration-1000 ease-[cubic-bezier(0.22,1.2,0.36,1)]" style={{ transform: `translateY(${y}px)` }} aria-hidden="true">
      <svg viewBox="0 0 104 140" className="absolute inset-0 h-[140px] w-[104px] overflow-visible">
        <path d="M8 110V-900M96 110V-900" stroke={INK} strokeWidth="4" />
      </svg>
      <div className="absolute top-[14px] left-[17px]"><Person seed={player.seed} size={70} hop={hop} /></div>
      <svg viewBox="0 0 104 140" className="absolute inset-0 h-[140px] w-[104px] overflow-visible">
        <path d="M0 92h104v46H0z" fill="#e6a91f" stroke={INK} strokeWidth="5" /><path d="M14 106h76M14 122h76" stroke={INK} strokeWidth="4" />
        <path d="M104 132h14" stroke={INK} strokeWidth="8" />
      </svg>
    </div>
  )
}

// The lit rooftop billboard that carries the question.
export function Billboard({ children, className = '' }) {
  return (
    <div className={`absolute top-[34px] left-[34px] h-[610px] w-[1024px] ${className}`}>
      <svg viewBox="0 0 1024 870" className="absolute inset-0 h-[870px] w-[1024px] overflow-visible" aria-hidden="true">
        <path d="M120 600V870M904 600V870M120 640L904 860M904 640L120 860" stroke="#0a1c1e" strokeWidth="14" />
        <path d="M-40 820H1120V1900H-40z" fill="#5c2719" stroke={INK} strokeWidth="6" />
        <path d="M0 0h1024v610H0z" fill="#e6a91f" stroke={INK} strokeWidth="6" />
        <path d="M22 22h980v566H22z" fill="#1f4d3a" stroke={INK} strokeWidth="5" />
        {Array.from({ length: 26 }, (_, i) => [11, 599].map((y) => <circle key={`${i}${y}`} cx={12 + i * 40} cy={y} r="5" fill="#fbf5e6" />))}
      </svg>
      <div className="absolute inset-[26px]">{children}</div>
    </div>
  )
}

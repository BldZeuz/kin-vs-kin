const FLAGS = ['#c8331f', '#fbf5e6', '#e6a91f', '#2f7a5b', '#4b86bd']
const LAMP = '#ffd36b'

function Bunting() {
  const drape = (x) => 6 + 40 * Math.sin((Math.PI * (x % 400)) / 400)
  return (
    <g>
      <path d="M0 6 Q200 86 400 6 Q600 86 800 6 Q1000 86 1200 6 Q1400 86 1600 6" fill="none" stroke="#fbf5e6" strokeWidth="3" />
      {Array.from({ length: 32 }, (_, i) => {
        const x = i * 50 + 10
        return (
          <g key={i} transform={`translate(${x} ${drape(x + 15)})`}>
            <path d={i % 2 ? 'M0 0h32l-4 32-12-9-12 9z' : 'M0 0h32L16 36z'} fill={FLAGS[i % 5]} className="animate-sway"
              style={{ transformOrigin: '16px 0', transformBox: 'view-box', animationDelay: `${-i * 0.37}s` }} />
          </g>
        )
      })}
    </g>
  )
}

// Bulbs strung from each house down to the board.
function StringLights({ flip }) {
  return (
    <g transform={flip ? 'translate(1600 0) scale(-1 1)' : undefined}>
      <path d="M248 190 Q300 168 350 208" fill="none" stroke="#0d1f28" strokeWidth="4" />
      <path d="M-20 130 Q110 190 250 120 Q330 80 420 96" fill="none" stroke="#0d1f28" strokeWidth="4" />
      {[[30, 148], [78, 158], [126, 160], [174, 152], [222, 135], [270, 112], [318, 98], [366, 93]].map(([x, y], i) => (
        <g key={x}>
          <path d={`M${x - 4} ${y - 2}h8v8h-8z`} fill="#0d1f28" />
          <circle cx={x} cy={y + 14} r="9" fill={LAMP} className="animate-twinkle" style={{ animationDelay: `${-i * 0.7}s` }} />
        </g>
      ))}
    </g>
  )
}

const BLOCKS = [
  [-10, 300, 170], [160, 210, 190], [350, 330, 150], [500, 180, 200], [700, 290, 170], [870, 150, 190], [1060, 320, 160], [1220, 200, 200], [1420, 280, 190],
]

// A city block after sunset. Shapes run past the stage so odd screen sizes have no bars.
export function Scenery({ board = true, moon = true }) {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <rect x="-3000" y="-3000" width="7600" height="3800" fill="#16323f" />
      {moon && <><circle cx="1130" cy="150" r="62" fill="#f3e3b5" /><circle cx="1108" cy="136" r="10" fill="#dcc88f" /><circle cx="1146" cy="170" r="15" fill="#dcc88f" /></>}
      <g fill="#c9dcd6">{[[300, 130], [470, 190], [590, 110], [760, 130], [930, 100], [1010, 210], [1300, 130], [680, 210]].map(([x, y], i) => <path key={x} d={`M${x} ${y - (i % 2 ? 7 : 5)}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} />)}</g>
      {BLOCKS.map(([x, y, w], b) => (
        <g key={x}>
          <path d={b % 2 ? `M${x} ${y + 46}L${x + w / 2} ${y}L${x + w} ${y + 46}V800H${x}z` : `M${x} ${y}h${w}V800H${x}z`} fill={b % 2 ? '#1f4656' : '#1b3d4c'} />
          <path d={b % 2 ? `M${x + w - 46} ${y - 18}h22v44h-22z` : `M${x + 26} ${y - 40}h44v40h-44zM${x + 22} ${y - 48}h52v10h-52z`} fill={b % 2 ? '#1f4656' : '#1b3d4c'} />
          {Array.from({ length: 24 }, (_, i) => {
            const wx = x + 24 + (i % 4) * ((w - 66) / 3)
            const lit = (i * 7 + b * 5) % 5 < 2
            return <path key={i} d={`M${wx} ${y + 74 + Math.floor(i / 4) * 74}h18v30h-18z`} fill={lit ? '#e3b04b' : '#16323f'} opacity={lit ? 0.75 : 1} />
          })}
        </g>
      ))}
      <rect x="-3000" y="768" width="7600" height="3200" fill="#2c353b" />
      <rect x="-3000" y="760" width="7600" height="20" fill="#a59c86" />
      <path d="M-3000 780h7600" stroke="#1a2024" strokeWidth="5" />
      {board && <>
      <path d="M332 600h28v196h-28zM1240 600h28v196h-28z" fill="#6f4826" />
      <path d="M300 788h92v16h-92zM1208 788h92v16h-92z" fill="#17100b" />
      </>}
      {board && <><StringLights /><StringLights flip /></>}
      <Bunting />
    </svg>
  )
}

export function Plywood({ children, className = '' }) {
  return (
    <div className={`relative border-[8px] border-[#6f4826] bg-ply shadow-[0_0_0_5px_#17100b,14px_16px_0_5px_#0d1f28] ${className}`}>
      <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1000 400" aria-hidden="true">
        <g fill="none" stroke="#c4945a" strokeWidth="2">
          <path d="M0 40q250 22 500 0t500 8M0 95q200-22 460 4t540-8M0 150q320 26 520 0t480 6M0 215q240-20 480 6t520-10M0 270q300 24 560-2t440 8M0 330q210-22 470 2t530-6M0 372q330 14 1000 0" />
          <ellipse cx="180" cy="182" rx="34" ry="9" /><ellipse cx="180" cy="182" rx="16" ry="4" />
          <ellipse cx="760" cy="300" rx="40" ry="10" /><ellipse cx="760" cy="300" rx="18" ry="4" />
        </g>
        <path d="M333 0h3v400h-3zM665 0h3v400h-3z" fill="#b98a50" />
      </svg>
      {[['left-2', 'top-2'], ['right-2', 'top-2'], ['left-2', 'bottom-2'], ['right-2', 'bottom-2']].map(([x, y]) => (
        <span key={x + y} className={`absolute ${x} ${y} h-3 w-3 rounded-full bg-bark`} />
      ))}
      <div className="relative h-full">{children}</div>
    </div>
  )
}

// Painted cloth banner with swallowtail ends, tied up to the bunting.
export function Banner({ children, className = '', fill = '#c8331f' }) {
  return (
    <div className={`absolute flex items-center justify-center text-center text-chalk ${className}`}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 1000 100" aria-hidden="true">
        <path d="M70 4V-40M930 4V-40" stroke="#fbf5e6" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d="M2 4Q500 14 998 4L976 50 998 97Q500 106 2 97L24 50z" fill={fill} stroke="#17100b" strokeWidth="6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <path d="M34 15Q500 25 966 15M34 86Q500 95 966 86" fill="none" stroke="#fbf5e6" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative">{children}</div>
    </div>
  )
}

// The scoring table in front of the board. Its cloth carries the status line.
export function Table({ children, status }) {
  return (
    <div className="absolute top-[664px] left-[372px] h-[236px] w-[856px]">
      <div className="flex h-[144px] items-end justify-between px-8">{children}</div>
      <svg viewBox="0 0 856 92" className="absolute bottom-0 left-0 h-[92px] w-full overflow-visible" aria-hidden="true">
        <defs><pattern id="gingham" width="44" height="44" patternUnits="userSpaceOnUse">
          <path d="M0 0h44v44H0z" fill="#fbf5e6" /><path d="M0 0h22v44H0z" fill="#c8331f" opacity=".5" /><path d="M0 0h44v22H0z" fill="#c8331f" opacity=".5" />
        </pattern></defs>
        <path d="M14 0H842L856 300H0z" fill="url(#gingham)" stroke="#17100b" strokeWidth="5" />
        <path d="M0-4h856V10H0z" fill="#6f4826" stroke="#17100b" strokeWidth="4" />
      </svg>
      {status && (
        <div key={status} className="absolute right-0 bottom-[12px] left-0 flex justify-center">
          <div className="animate-pop border-[5px] border-[#17100b] bg-chalk px-8 py-1 text-[40px] leading-[46px] font-extrabold whitespace-nowrap" role="status">{status}</div>
        </div>
      )}
    </div>
  )
}

// A tin money box used for the bank and the Quick Five total.
export const Till = ({ label, value }) => (
  <div className="w-[210px] border-[5px] border-[#17100b] bg-mustard p-[6px] text-center">
    <div className="text-[23px] leading-[28px] font-extrabold">{label}</div>
    <div className="bg-[#17100b] font-sign text-[68px] leading-[88px] text-[#ffd36b]">{value}</div>
  </div>
)

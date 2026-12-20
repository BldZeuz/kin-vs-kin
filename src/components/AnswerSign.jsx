import { ShopIcon } from '../art/ShopIcon.jsx'

const TILT = [-1.1, 0.8, -0.5, 1.2, 0.9, -1, 0.6, -0.8]
const TRIM = [0, 10, 4, 12, 8, 2, 10, 6]
// Each shop on the block has its own sign colors.
const SHOP = [
  ['#1f5a43', '#ffd36b'], ['#7a3a1d', '#fbf5e6'], ['#1b5866', '#fbf5e6'], ['#5d5a1e', '#ffd36b'],
  ['#1b5866', '#ffd36b'], ['#5d5a1e', '#fbf5e6'], ['#1f5a43', '#fbf5e6'], ['#7a3a1d', '#ffd36b'],
]

// One line when it stays readable; otherwise two lines that end above the points tag.
const fontFor = (text, width) => {
  const oneLine = (width - 46) / (text.length * 0.56)
  if (oneLine >= 34) return Math.floor(Math.min(58, oneLine))
  const longest = Math.max(...text.split(' ').map((w) => w.length))
  const perArea = Math.sqrt(((width - 44) * 74) / (text.length * 0.6))
  return Math.floor(Math.min(38, (width - 46) / (longest * 0.56), perArea))
}

export function AnswerSign({ answer, n, width, height }) {
  const w = width - TRIM[n % 8]
  const [bg, ink] = SHOP[n % 8]
  const face = 'absolute inset-0 flex items-center justify-center border-[5px] border-[#17100b] backface-hidden'
  return (
    <div style={{ width, height: height + 22, animationDelay: `${n * 70}ms` }} className="animate-drop">
      <div style={{ rotate: `${TILT[n % 8]}deg` }} className="flex flex-col items-center">
        <svg width={w} height="22" aria-hidden="true">
          <path d={`M${w * 0.2} 0v22M${w * 0.8} 0v22`} stroke="#17100b" strokeWidth="5" />
        </svg>
        <div className="perspective-[900px]" style={{ width: w, height: height - TRIM[(n + 3) % 8] }}>
          <div className={`relative h-full w-full transition-transform duration-700 ease-[cubic-bezier(.4,1.6,.5,1)] transform-3d ${answer ? 'rotate-x-180' : ''}`}>
            <div className={face} style={{ background: bg, color: ink }} aria-label={answer ? undefined : 'Covered answer'}>
              <span className="absolute inset-[7px] border-[3px] border-current" />
              <ShopIcon n={n} size={height * 0.54} />
            </div>
            <div className={`${face} rotate-x-180 bg-chalk px-4 pb-10`}>
              <span className="absolute inset-[7px] border-[3px] border-tomato" />
              {answer && (
                <>
                  <span className="motion-only pointer-events-none absolute inset-0 animate-burst rounded-full border-[6px] border-[#ffd36b]" aria-hidden="true" />
                  <span className="relative text-center leading-[0.96] font-extrabold text-balance" style={{ fontSize: fontFor(answer.text, w) }}>{answer.text}</span>
                  <span className="shimmer-sweep absolute -right-[9px] -bottom-[11px] flex items-center gap-2 border-[5px] border-[#17100b] bg-mustard pr-4 pl-3 font-sign text-[42px] leading-[48px]">
                    <i className="h-3 w-3 rounded-full bg-[#17100b]" />{answer.points}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

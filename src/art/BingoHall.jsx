import { Ball } from '../components/BingoBits.jsx'

// A painted barangay hall. Shapes extend past 1600x900 for wide and tall screens.
const INK = '#17100b'

export function BingoBackdrop() {
  return (
    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <pattern id="hall-tiles" width="120" height="60" patternUnits="userSpaceOnUse">
          <path d="M0 0h120v60H0z" fill="#fbf5e6" /><path d="M0 0h60v30H0zM60 30h60v30H60z" fill="#c9566f" />
        </pattern>
      </defs>
      <rect x="-3000" y="-3000" width="7600" height="6900" fill="#bcdccd" />
      <rect x="-3000" y="560" width="7600" height="280" fill="#7fb8a3" />
      <path d="M-3000 560h7600" stroke={INK} strokeWidth="7" />
      <rect x="-3000" y="840" width="7600" height="3000" fill="url(#hall-tiles)" />
      <path d="M-3000 840h7600" stroke={INK} strokeWidth="7" />
    </svg>
  )
}

export const BingoTitle = () => (
  <>
    <div className="absolute top-[130px] right-[200px] bottom-[170px] left-[200px] flex flex-col items-center justify-center border-[8px] border-[#17100b] bg-[#e07a94] text-center shadow-[12px_14px_0_#17100b]">
      <div className="flex gap-5">{[7, 22, 38, 54, 71].map((n) => <Ball key={n} number={n} size={190} />)}</div>
      <h1 className="mt-6 font-sign text-[190px] leading-none text-chalk [text-shadow:8px_8px_0_#17100b]">Bingo</h1>
      <p className="mt-6 bg-[#17100b] px-8 py-2 text-[42px] font-extrabold text-[#ffd36b]">Get your phone ready to scan</p>
    </div>
  </>
)

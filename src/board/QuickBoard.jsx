import { BoardFrame, Digits, StatusBar } from '../art/SurveyStage.jsx'
import { Clock } from '../components/Clock.jsx'
import { TeamDesk } from '../components/TeamDesk.jsx'
import { useCountUp } from '../components/hooks.js'
import { paint } from '../components/palette.js'

const COLORS = ['tomato', 'blue']

// One lit row: the words, then the points.
function Cell({ row }) {
  const scored = row && row.points !== null
  return (
    <div className="flex h-[66px] items-stretch overflow-hidden rounded-[8px] border-[4px] border-[#3a4a92] bg-[#05071a] text-[#ffe08a]">
      <span className="flex min-w-0 flex-1 items-center px-3 leading-none font-extrabold uppercase" style={{ fontSize: (row?.text.length ?? 0) > 15 ? 22 : 31 }}>
        {row && <span className="line-clamp-2 origin-left animate-unroll wrap-anywhere">{row.text}</span>}
      </span>
      <span className="flex w-[82px] shrink-0 items-center justify-center border-l-[4px] border-[#3a4a92] text-[44px] font-extrabold tabular-nums">
        {scored && <span className={`animate-stamp ${row.points ? '' : 'text-[#ff6b5e]'}`}>{row.points}</span>}
      </span>
    </div>
  )
}

function Waiting({ v, at, muted }) {
  const title = 'font-sign leading-tight text-[#ffc93c] [text-shadow:6px_7px_0_#d3222a]'
  return (
    <div key={v.phase + v.player} className="flex h-full animate-drop flex-col items-center justify-center gap-4 text-center text-white">
      {v.phase === 'intro' && (
        <>
          <div className={title} style={{ fontSize: Math.min(150, 1500 / Math.max(8, v.players[v.player].length)) }}>{v.players[v.player]}</div>
          <div className="rounded-full bg-white px-10 py-1.5 text-[44px] font-extrabold text-[#0b1330]">Five questions, {v.player ? 25 : 20} seconds</div>
        </>
      )}
      {v.phase === 'run' && (
        <div className="flex items-center gap-24">
          <Clock clock={v.clock} at={at} size={390} muted={muted} />
          <div>
            <div className="text-[48px] font-extrabold">Question</div>
            <div className={`${title} text-[210px]! leading-none!`}>{v.at + 1}</div>
            <div className="mt-4 flex justify-center gap-3">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-6 w-6 rounded-full border-4 border-[#ffc93c] ${i === v.at ? 'bg-[#ffc93c]' : ''}`} />)}</div>
          </div>
        </div>
      )}
      {v.phase === 'review' && <div className={`${title} text-[180px]`}>Time!</div>}
    </div>
  )
}

export function QuickBoard({ view: v, at, muted }) {
  const total = useCountUp(v.total ?? 0, 500)
  const live = ['intro', 'run', 'review'].includes(v.phase)
  const status = {
    intro: v.covered ? `${v.players[0]}'s answers are covered` : 'Reach 200 together to win',
    run: `${v.players[v.player]}, answer fast!`,
    review: 'Checking the answers',
    reveal: `How did ${v.players[v.player]} do?`,
    done: v.won ? 'They did it! 200 and over' : `So close: ${200 - v.total} short`,
  }[v.phase]
  return (
    <>
      {v.players.map((p, i) => (
        <TeamDesk key={i} side={i} score={false} family={{ name: p, color: COLORS[i], players: [p] }}
          active={v.player === i && v.phase !== 'done' ? 0 : null} hopping={Boolean(v.won)} />
      ))}
      <div className="absolute top-[22px] left-0 w-full text-center font-sign text-[84px] leading-none text-[#ffc93c] [text-shadow:5px_6px_0_#0b1330]">Quick Five</div>
      <BoardFrame x={270} y={128} w={1060} h={544}>
        {live ? <Waiting v={v} at={at} muted={muted} /> : (
          <div className="grid h-full grid-cols-[1fr_338px_338px] content-center gap-x-3 gap-y-[9px] px-2">
            <span />
            {v.players.map((p, i) => <div key={i} className="truncate rounded-[8px] text-center text-[30px] leading-[44px] font-extrabold" style={{ background: paint(COLORS[i]).hex, color: paint(COLORS[i]).ink }}>{p}</div>)}
            {v.questions.map((q, i) => (
              <div key={i} className="contents">
                <div className="flex items-center text-[25px] leading-[1.02] font-extrabold text-white">{q}</div>
                <Cell row={v.rows[0][i]} /><Cell row={v.rows[1][i]} />
              </div>
            ))}
          </div>
        )}
      </BoardFrame>
      {v.total !== null && (
        <div className="absolute top-[688px] left-0 flex w-full items-center justify-center gap-5">
          <span className="text-[40px] font-extrabold text-white">Total</span>
          <Digits size={88} className={`h-[104px] w-[220px] ${total >= 200 ? 'text-[#7dff9a]!' : ''}`}>{total}</Digits>
          <div className="w-[330px]">
            <div className="h-[34px] overflow-hidden rounded-full border-[5px] border-[#0b1330] bg-[#0a0d24]">
              <div className={`h-full transition-[width] duration-500 ${total >= 200 ? 'bg-[#39c464]' : 'bg-[#ffc93c]'}`} style={{ width: `${Math.min(100, total / 2)}%` }} />
            </div>
            <div className="mx-auto mt-1 w-fit rounded-full bg-[#0b1330] px-4 py-1 text-[26px] leading-none font-extrabold text-white">Goal: 200</div>
          </div>
        </div>
      )}
      <StatusBar>{status}</StatusBar>
    </>
  )
}

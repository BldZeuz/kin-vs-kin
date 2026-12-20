import { Banner, Plywood, Table, Till } from '../art/Scenery.jsx'
import { Clock } from '../components/Clock.jsx'
import { FamilyHouse } from '../components/FamilyHouse.jsx'
import { useCountUp } from '../components/hooks.js'
import { paint } from '../components/palette.js'

const COLORS = ['tomato', 'blue']

function Cell({ row }) {
  const scored = row && row.points !== null
  return (
    <div className={`flex h-[64px] items-stretch border-[5px] border-[#17100b] ${row ? 'bg-chalk' : 'bg-[#8a5c30]'}`}>
      <span className="flex min-w-0 flex-1 items-center px-3 leading-none font-extrabold" style={{ fontSize: (row?.text.length ?? 0) > 16 ? 24 : 34 }}>
        {row && <span className="line-clamp-2 origin-left animate-unroll wrap-anywhere">{row.text}</span>}
      </span>
      <span className={`flex w-[84px] items-center justify-center border-l-[5px] border-[#17100b] font-sign text-[40px] ${scored && row.points ? 'shimmer-sweep bg-mustard' : ''}`}>
        {scored && <span className="animate-stamp">{row.points}</span>}
      </span>
    </div>
  )
}

function Waiting({ v, at, muted }) {
  return (
    <div key={v.phase + v.player} className="flex h-full animate-drop flex-col items-center justify-center gap-4 text-center">
      {v.phase === 'intro' && (
        <>
          <div className="font-sign text-[120px] leading-tight text-tomato [text-shadow:5px_5px_0_#17100b]">{v.players[v.player]}</div>
          <div className="bg-[#17100b] px-8 py-2 text-[46px] font-extrabold text-[#ffd36b]">Five questions, {v.player ? 25 : 20} seconds</div>
        </>
      )}
      {v.phase === 'run' && (
        <div className="flex items-center gap-20">
          <Clock clock={v.clock} at={at} size={380} muted={muted} />
          <div>
            <div className="text-[48px] font-extrabold">Question</div>
            <div className="font-sign text-[200px] leading-none text-tomato [text-shadow:5px_5px_0_#17100b]">{v.at + 1}</div>
            <div className="mt-4 flex justify-center gap-3">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={`h-6 w-6 border-4 border-[#17100b] ${i === v.at ? 'bg-mustard' : 'bg-[#8a5c30]'}`} />)}</div>
          </div>
        </div>
      )}
      {v.phase === 'review' && <div className="font-sign text-[150px] text-tomato [text-shadow:5px_5px_0_#17100b]">Time!</div>}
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
        <FamilyHouse key={i} side={i} score={false} family={{ name: p, color: COLORS[i], players: [p] }}
          active={v.player === i && v.phase !== 'done' ? 0 : null} hopping={Boolean(v.won)} />
      ))}
      <Banner className="top-[58px] left-[470px] h-[116px] w-[660px]"><div className="font-sign text-[68px] leading-none">Quick Five</div></Banner>
      <Plywood className="absolute! top-[188px] left-[278px] h-[466px] w-[1044px]">
        {live ? <Waiting v={v} at={at} muted={muted} /> : (
          <div className="grid h-full grid-cols-[1fr_338px_338px] content-center gap-x-4 gap-y-[9px] px-5">
            <span />
            {v.players.map((p, i) => <div key={i} className="truncate border-[5px] border-[#17100b] text-center text-[30px] leading-[40px] font-extrabold" style={{ background: paint(COLORS[i]).hex, color: paint(COLORS[i]).ink }}>{p}</div>)}
            {v.questions.map((q, i) => (
              <div key={i} className="contents">
                <div className="flex items-center text-[25px] leading-[1.02] font-extrabold">{q}</div>
                <Cell row={v.rows[0][i]} /><Cell row={v.rows[1][i]} />
              </div>
            ))}
          </div>
        )}
      </Plywood>
      <Table status={status}>
        {v.total !== null && (
          <div className="mx-auto flex items-end gap-4">
            <div className={v.won ? 'shimmer-sweep' : ''}><Till label="Total, needs 200" value={total} /></div>
            <div className="mb-1 hidden w-[230px] border-[5px] border-[#17100b] bg-chalk p-2.5 sm:block">
              <div className="mb-1 flex justify-between text-[18px] leading-none font-extrabold">
                <span>Goal</span>
                <span className="tabular-nums">{Math.min(100, Math.round((total / 200) * 100))}%</span>
              </div>
              <div className="h-[26px] w-full overflow-hidden border-[4px] border-[#17100b] bg-[#2e1d14]/15">
                <div
                  className={`h-full transition-[width] duration-500 ${total >= 200 ? 'shimmer-sweep bg-bottle' : 'bg-mustard'}`}
                  style={{ width: `${Math.min(100, (total / 200) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </Table>
    </>
  )
}

import { useEffect, useState } from 'react'
import { Ball } from '../components/BingoBits.jsx'
import { connect } from '../sync/socket.js'

const card = 'border-[6px] border-[#17100b] bg-chalk p-5'
const cell = 'px-3 py-2.5 text-right tabular-nums'
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const day = (at) => new Date(at).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// `stats` is undefined until the server answers, and null when no host has shared any.
function useStats() {
  const [stats, setStats] = useState(undefined)
  useEffect(() => connect('stats', { onMessage: (m) => m.type === 'stats' && setStats(m.stats) }).close, [])
  return stats
}

function Totals({ stats }) {
  const list = [
    ['Rounds played', stats.rounds],
    ['Players', stats.players],
    ['Bingos', stats.wins],
    ['Numbers called before the first bingo, on average', stats.averageCalls ?? 'None yet'],
  ]
  return (
    <dl className={`${card} grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4`}>
      {list.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-lg leading-tight font-bold">{label}</dt>
          <dd className="text-5xl leading-none font-extrabold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Players({ table }) {
  return (
    <section className={`${card} min-w-0`}>
      <h2 className="font-sign text-3xl text-tomato">Players</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-lg">
          <thead>
            <tr className="border-b-4 border-bark align-bottom leading-tight">
              <th scope="col" className="py-2 pr-3 text-left">Name</th>
              {['Wins', 'Balance', 'Rounds', 'Rounds won', 'Fastest win'].map((h) => <th key={h} scope="col" className={cell}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y-2 divide-bark/20">
            {table.map((p, i) => (
              <tr key={i}>
                <th scope="row" className="py-2.5 pr-3 text-left text-xl font-extrabold whitespace-nowrap">{p.name}</th>
                <td className={`${cell} text-xl font-extrabold`}>{p.wins}</td>
                <td className={cell}>{p.balance ? `${p.balance}%` : '-'}</td>
                <td className={cell}>{p.rounds}</td>
                <td className={cell}>{Math.round((100 * p.roundsWon) / p.rounds)}%</td>
                <td className={`${cell} whitespace-nowrap`}>{p.fastest ? count(p.fastest, 'number') : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 leading-snug"><b>Balance</b> is how likely the number that finishes a player&rsquo;s card is to be called, compared with normal (100%). Each win ahead of the player with the fewest wins in this game takes off 20%, down to 50%. If that number also finishes the card of someone with a higher balance, the higher one counts. Numbers the host taps are not affected.</p>
    </section>
  )
}

function Numbers({ numbers }) {
  return (
    <section className={card}>
      <h2 className="font-sign text-3xl text-tomato">Most called numbers</h2>
      <ol className="mt-4 grid grid-cols-5 gap-x-2 gap-y-4">
        {numbers.map((n) => (
          <li key={n.number} className="flex flex-col items-center">
            <Ball number={n.number} size={58} />
            <span className="mt-1 text-base font-bold whitespace-nowrap">{count(n.count, 'time')}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Recent({ rounds }) {
  return (
    <section className={card}>
      <h2 className="font-sign text-3xl text-tomato">Latest rounds</h2>
      <ol className="mt-2 divide-y-2 divide-bark/20">
        {rounds.map((r, i) => (
          <li key={i} className="py-3">
            <p className="text-xl leading-tight font-extrabold">{r.winners.length ? r.winners.map((w) => `${w.name} (${count(w.calls, 'number')})`).join(', ') : 'No bingo yet'}</p>
            <p className="mt-1 leading-snug">{r.game}. {count(r.players, 'player')}, {count(r.calls, 'number')} called. {day(r.at)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function StatsApp() {
  const stats = useStats()
  useEffect(() => { document.title = 'Bingo statistics' }, [])
  const empty = stats === undefined ? 'Loading...'
    : stats === null ? 'Open the host screen and the statistics will show here.'
      : stats.rounds === 0 ? 'No rounds yet. Statistics start with the first number called.' : null
  return (
    <main className="min-h-dvh bg-plum px-4 py-8 text-bark">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-sign text-5xl text-chalk sm:text-6xl">Bingo statistics</h1>
        {empty ? <p className={`${card} mt-6 text-2xl font-bold`} role="status">{empty}</p> : (
          <div className="mt-6 grid gap-6">
            <Totals stats={stats} />
            <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
              <Players table={stats.table} />
              <div className="grid gap-6"><Numbers numbers={stats.numbers} /><Recent rounds={stats.recent} /></div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

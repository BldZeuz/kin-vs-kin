import { paint } from '../components/palette.js'
import { keyLabel } from './playerKeys.js'
import { Btn, HostClock } from './ui.jsx'

const Step = ({ n, children }) => (
  <h3 className="mb-2 flex items-center gap-2 text-lg font-extrabold">
    <span className="grid h-7 w-7 shrink-0 place-items-center bg-bark text-base text-chalk">{n}</span>
    {children}
  </h3>
)

const seconds = (n) => `${n} second${n === 1 ? '' : 's'}`

// Players call out their bids. The host only sets who is lowest and at how many
// seconds; both can be changed freely until the song plays.
export function BiddingControls({ t, dispatch, canAudio }) {
  const { bidder, sec } = t.bid
  const name = t.players[bidder]?.name
  return (
    <div className="space-y-4">
      <p>Players take turns saying how few seconds they need. The lowest bid gets to guess.</p>
      <div>
        <Step n={1}>Who has the lowest bid?</Step>
        <div className={`grid gap-2 ${t.players.length > 4 ? 'grid-cols-[repeat(auto-fill,minmax(110px,1fr))]' : 'grid-cols-2 sm:grid-cols-4'}`} role="group" aria-label="Lowest bidder">
          {t.players.map((p, i) => {
            const on = i === bidder
            return (
              <button key={i} type="button" aria-pressed={on} onClick={() => dispatch({ type: 'T_BID', player: i, sec })}
                style={{ background: paint(p.color).hex, color: paint(p.color).ink }}
                className={`min-w-0 border-4 border-bark px-2 py-2 font-extrabold ${on ? 'ring-4 ring-mustard ring-offset-2' : 'opacity-60 hover:opacity-100'}`}>
                <span className="block truncate text-lg">{on && '✓ '}{p.name}</span>
                {keyLabel(i) && <span className="block text-xs">{keyLabel(i)}</span>}
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <Step n={2}>How many seconds?</Step>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Seconds bid">
          {Array.from({ length: t.bidMax }, (_, i) => i + 1).map((n) => (
            <Btn key={n} look={n === sec ? 'yes' : 'plain'} aria-pressed={n === sec} className="min-w-11 text-xl"
              onClick={() => dispatch({ type: 'T_BID', player: bidder, sec: n })}>
              {n}
            </Btn>
          ))}
        </div>
      </div>
      <div>
        <Step n={3}>When nobody goes lower</Step>
        <Btn look="main" big onClick={() => dispatch({ type: 'T_LOCK_BID' })}>
          {canAudio ? `▶ Play ${seconds(sec)} for ${name}` : `Start ${name}’s turn (${seconds(sec)})`}
        </Btn>
      </div>
      <div className="flex flex-wrap gap-2 border-t-2 border-bark/20 pt-3">
        <Btn onClick={() => dispatch({ type: 'T_HINT' })} disabled={t.hintsShown >= 3}>Show another hint ({t.hintsShown} of 3 shown)</Btn>
        <Btn onClick={() => dispatch({ type: 'T_REVEAL' })}>No bids: show the answer</Btn>
      </div>
    </div>
  )
}

export function BidAnswerControls({ t, dispatch, canAudio, onExpire }) {
  const { sec } = t.bid
  const win = t.points * 2
  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-extrabold">Did {t.players[t.answering]?.name} name the song?</h2>
      <div className="flex flex-wrap gap-3">
        <Btn autoFocus look="yes" big onClick={() => dispatch({ type: 'T_JUDGE', correct: true })}>✓ Right (+{win}) · Key R</Btn>
        <Btn look="main" big onClick={() => dispatch({ type: 'T_JUDGE', correct: false })}>✕ Wrong (0) · Key W</Btn>
        {t.artistBonus > 0 && (
          <Btn look="yes" onClick={() => dispatch({ type: 'T_JUDGE', correct: true, bonus: true })}>★ Right, and the artist too (+{win + t.artistBonus})</Btn>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t-2 border-bark/20 pt-3">
        {canAudio && <Btn onClick={() => dispatch({ type: 'T_PLAY_CLIP', reverse: false })}>▶ Play the {seconds(sec)} again</Btn>}
        {canAudio && t.playback.playing && <Btn onClick={() => dispatch({ type: 'T_STOP_PLAY' })}>■ Stop</Btn>}
        <Btn onClick={() => dispatch({ type: 'T_HINT' })} disabled={t.hintsShown >= 3}>Show another hint ({t.hintsShown} of 3 shown)</Btn>
      </div>
      {t.clock && (
        <div className="flex flex-wrap items-center gap-3">
          <HostClock clock={t.clock} dispatch={dispatch} onExpire={onExpire} />
          <Btn onClick={() => dispatch({ type: 'T_ADD_TIME', seconds: 10 })}>+10 seconds</Btn>
        </div>
      )}
    </div>
  )
}

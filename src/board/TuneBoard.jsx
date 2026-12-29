import { Equalizer, Record } from '../art/VideokeStage.jsx'
import { Clock } from '../components/Clock.jsx'
import { Enter } from '../components/Enter.jsx'
import { paint } from '../components/palette.js'
import { Desks, Finale, fit, Pill, ScoreDesk } from '../components/Show.jsx'
import { isCrowd, rankByScore, ScoreWall } from './Crowd.jsx'

const MODES = { classic: 'Buzz in', bid: 'Bid a note', reverse: 'Backwards', continue: 'Finish the lyrics', lyrics: 'Guess by lyrics' }
const NEON = '#6ff3ff'
const glow = '[text-shadow:0_0_26px_#ff2fb0,0_5px_0_#160632]'

// The big screen over the stage.
const Screen = ({ v, children, red }) => (
  <div className="relative flex h-full flex-col items-center rounded-[24px] border-[7px] px-9 py-5 text-center transition-colors duration-300"
    style={{ borderColor: red ? '#ff3b4e' : '#ff62c8', background: 'radial-gradient(circle at 50% 35%, #3a0f66f2, #160632f7)', boxShadow: `0 0 60px ${red ? '#ff3b4e' : '#ff2fb0'}, inset 0 0 60px #0b0320` }}>
    <div className="flex w-full items-center justify-between text-[34px] leading-none font-extrabold text-white"><span style={{ color: NEON }}>{MODES[v.mode]}</span><span>Song {v.round + 1} of {v.totalRounds}</span></div>
    {children}
  </div>
)

function Hints({ hints }) {
  const items = [[hints?.category, 'Category'], [hints?.year, 'Year'], [hints?.hint, 'Clue']].filter(([x]) => x)
  return items.length > 0 && (
    <div className="flex flex-wrap justify-center gap-3">
      {items.map(([x, label]) => <div key={label} className="animate-pop rounded-full bg-white px-6 text-[28px] leading-[46px] font-extrabold text-[#3a0f66]">{label}: {x}</div>)}
    </div>
  )
}

const Intro = ({ v }) => (
  <Screen v={v}>
    <Enter move="zoom" className="m-auto">
      <h1 className={`font-sign text-[190px] leading-none text-white ${glow}`}>Song {v.round + 1}</h1>
      <p className="mt-8 text-[48px] font-extrabold" style={{ color: NEON }}>Get ready!</p>
    </Enter>
  </Screen>
)

// The bid drops down the ladder as players dare each other.
function Bidding({ v }) {
  const leader = v.players[v.bid.bidder]
  return (
    <Screen v={v}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6">
        <Hints hints={v.hints} />
        <p className="text-[50px] leading-none font-extrabold text-white">I can name that song in</p>
        <Enter key={v.bid.sec} move="zoom" className="flex items-baseline gap-6 whitespace-nowrap" >
          <span className={`text-[230px] leading-[0.85] font-extrabold tabular-nums ${glow}`} style={{ color: '#ffd24a' }}>{v.bid.sec}</span>
          <span className="text-[70px] leading-none font-extrabold text-white">{v.bid.sec === 1 ? 'second' : 'seconds'}</span>
        </Enter>
      </div>
      {leader && <Pill style={{ background: paint(leader.color).hex, color: paint(leader.color).ink }}>{leader.name} has the bid</Pill>}
    </Screen>
  )
}

function Lyrics({ v }) {
  if (v.mode === 'continue') return (
    <div className="flex max-w-[1330px] flex-col items-center gap-8">
      <p className="leading-[1.15] font-extrabold text-balance text-white" style={{ fontSize: fit(v.lyrics.beforeLine, [[36, 72], [60, 58], [999, 46]]) }}>{v.lyrics.beforeLine}</p>
      <div className="flex flex-wrap justify-center gap-4">
        {(v.lyrics.blankSlots ?? []).map((slot, i) => <span key={i} className="inline-flex h-[78px] min-w-[110px] items-center justify-center rounded-[10px] border-b-[8px] border-[#ffd24a] bg-black/45 px-5 text-[42px] font-extrabold text-[#ffd24a]">{slot}</span>)}
      </div>
      <p className="text-[36px] font-extrabold" style={{ color: NEON }}>Sing the missing words when the music stops!</p>
    </div>
  )
  const lines = v.lyrics.shownLyrics ?? []
  return (
    <div className="flex w-full max-w-[1300px] flex-col gap-4">
      {lines.map((line, i) => <Enter key={i} move="slide" className={`leading-[1.15] font-extrabold ${i === lines.length - 1 ? 'text-[#ffd24a]' : 'text-white'}`} style={{ fontSize: fit(line, [[36, 62], [56, 48], [999, 38]]) * (lines.length > 4 ? 0.75 : 1) }}>{line}</Enter>)}
      {lines.length < v.lyrics.totalLyrics && <p className="text-[30px] font-extrabold" style={{ color: NEON }}>Line {lines.length} of {v.lyrics.totalLyrics}</p>}
    </div>
  )
}

function Playing({ v, at, muted }) {
  const reverse = v.playback.mode === 'reverse' || v.mode === 'reverse'
  const player = v.answering !== null ? v.players[v.answering] : null
  const words = ['lyrics', 'continue'].includes(v.mode) && v.lyrics
  const on = v.playback.playing
  return (
    <Screen v={v} red={reverse}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6">
        {words ? <Lyrics v={v} /> : (
          <div className="flex items-center gap-14">
            <Record playing={on} reverse={reverse} />
            <div className="flex flex-col items-start gap-7 text-left">
              <h1 className={`font-sign text-[78px] leading-none whitespace-nowrap text-white ${glow}`}>{v.phase === 'bid_play' ? `${v.bid.sec} ${v.bid.sec === 1 ? 'second' : 'seconds'}!` : reverse ? 'Playing backwards' : 'Name that song!'}</h1>
              <Equalizer playing={on} reverse={reverse} />
            </div>
          </div>
        )}
        <Hints hints={v.hints} />
      </div>
      <div className="flex h-[104px] shrink-0 items-center justify-center gap-6">
        {v.phase === 'play' && <Pill className="bg-[#6ff3ff] text-[#160632]">Buzz in when you know it!</Pill>}
        {(v.phase === 'answer' || v.phase === 'bid_play') && player && <Pill style={{ background: paint(player.color).hex, color: paint(player.color).ink }}>{player.name}, your answer?</Pill>}
        {v.clock && <Clock clock={v.clock} at={at} size={104} muted={muted} />}
      </div>
    </Screen>
  )
}

// Clear words for the score change; empty when nobody answered.
const resultText = (v) => {
  const r = v.lastResult
  if (!r) return null
  const name = v.players[r.player]?.name
  return r.correct ? `${name} gets +${r.delta}${r.bonus ? ', with the artist bonus!' : '!'}` : `${name} missed`
}

function Reveal({ v }) {
  const r = v.reveal
  const result = resultText(v)
  return (
    <Screen v={v}>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-12">
        <Enter move="roll"><Record playing={v.playback.playing} size={300} /></Enter>
        <Enter move="slide" className="max-w-[960px] text-left">
          <h1 className={`font-sign leading-[1.08] text-balance text-white ${glow}`} style={{ fontSize: fit(r.title, [[14, 116], [22, 92], [34, 70], [999, 52]]) }}>{r.title}</h1>
          <p className="mt-4 text-[48px] leading-tight font-extrabold text-[#ffd24a]">{r.artist}</p>
          <p className="mt-2 text-[32px] font-extrabold" style={{ color: NEON }}>{[r.category, r.year].filter(Boolean).join(', ')}</p>
          {v.mode === 'continue' && r.blankLine && <p className="mt-4 text-[40px] leading-tight font-extrabold text-balance text-white">&ldquo;{r.blankLine}&rdquo;</p>}
        </Enter>
      </div>
      <div className="flex h-[70px] shrink-0 items-center">{result && <Pill className={v.lastResult.correct ? 'bg-[#1f9d55] text-white' : 'bg-[#d42a22] text-white'}>{result}</Pill>}</div>
    </Screen>
  )
}

function CrowdScores({ v }) {
  const answering = v.phase === 'answer' || v.phase === 'bid_play'
  return (
    <ScoreWall bg="#3a0f66" players={v.players.map((p, i) => ({
      name: p.name, color: p.color, text: p.score, negative: p.score < 0,
      tone: (answering && v.answering === i) || (v.phase === 'bidding' && v.bid.bidder === i) ? 'on' : null,
      dim: v.phase === 'play' && v.tried.includes(i),
    }))} />
  )
}

export function TuneBoard({ view: v, at, muted }) {
  const crowd = isCrowd(v.players.length)
  const over = v.phase === 'over'
  const live = v.phase === 'answer' || v.phase === 'bid_play'
  return (
    <>
      <div className={`absolute top-[24px] right-[60px] left-[60px] ${over ? 'h-[850px]' : 'h-[636px]'}`}>
        {v.phase === 'intro' && <Intro v={v} />}
        {v.phase === 'bidding' && <Bidding v={v} />}
        {['play', 'bid_play', 'answer'].includes(v.phase) && <Playing key={v.round} v={v} at={at} muted={muted} />}
        {v.phase === 'reveal' && v.reveal && <Reveal v={v} />}
        {over && <Finale theme="tune" label="Videoke Champion" count={v.players.length} winners={v.champions.map((i) => v.players[i])} ranked={rankByScore(v.players, v.champions, (n) => n)} />}
      </div>
      {!over && crowd && <CrowdScores v={v} />}
      {!over && !crowd && (
        <Desks>
          {v.players.map((p, i) => {
            const active = live && v.answering === i
            const leads = v.phase === 'bidding' && v.bid.bidder === i
            const tried = v.phase === 'play' && v.tried.includes(i)
            return <ScoreDesk key={i} theme="tune" player={p} count={v.players.length} active={active} on={leads} tried={tried} badge={active ? 'Answering' : leads ? 'Has the bid' : tried ? 'Tried' : null} />
          })}
        </Desks>
      )}
    </>
  )
}

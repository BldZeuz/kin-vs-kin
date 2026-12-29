import { Person } from '../art/Person.jsx'
import { Clock } from '../components/Clock.jsx'
import { Enter } from '../components/Enter.jsx'
import { useCountUp } from '../components/hooks.js'
import { paint } from '../components/palette.js'
import { isCrowd, RankGrid, rankByScore, ScoreWall, winTitle } from './Crowd.jsx'
import { ScorePop } from './StageFx.jsx'

const MODE_BADGE = {
  classic: 'Classic Buzz-In',
  bid: 'Bid-a-Note',
  reverse: '↺ Reverse Clip',
  continue: 'Continue the Lyrics',
  lyrics: 'Guess by Lyrics',
}

const fit = (text, steps) => steps.find(([max]) => (text?.length ?? 0) <= max)[1]

function Vinyl({ playing, reverse }) {
  const spin = playing ? (reverse ? 'animate-spin-rev' : 'animate-spin-slow') : ''
  return (
    <div className="relative flex h-[280px] w-[280px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 280 280" className={`h-full w-full drop-shadow-[8px_10px_0_#081216] ${spin}`} aria-hidden="true">
        <circle cx="140" cy="140" r="130" fill="#17100b" stroke="#081216" strokeWidth="8" />
        {[108, 92, 76, 62].map((r) => (
          <circle key={r} cx="140" cy="140" r={r} fill="none" stroke="#2c3e45" strokeWidth="3" />
        ))}
        <path d="M140 24a116 116 0 0 1 82 34" fill="none" stroke="#ffffff" strokeWidth="5" opacity="0.12" strokeLinecap="round" />
        <circle cx="140" cy="140" r="46" fill={reverse ? '#c8331f' : '#e6a91f'} stroke="#17100b" strokeWidth="5" />
        <text x="140" y="132" textAnchor="middle" fontFamily="Shrikhand" fontSize="22" fill={reverse ? '#ffd36b' : '#17100b'}>
          {reverse ? 'REV' : 'HI-FI'}
        </text>
        <text x="140" y="156" textAnchor="middle" fontFamily="Barlow Semi Condensed" fontWeight="800" fontSize="14" fill={reverse ? '#fbf5e6' : '#17100b'}>
          45 RPM
        </text>
        <circle cx="140" cy="140" r="11" fill="#0b262c" stroke="#17100b" strokeWidth="4" />
      </svg>
    </div>
  )
}

function Equalizer({ playing, reverse }) {
  const bars = [0.65, 0.9, 0.5, 1, 0.72, 0.88, 0.45, 0.95, 0.6, 0.82]
  return (
    <div className="flex h-[84px] items-end gap-2.5" aria-hidden="true">
      {bars.map((h, i) => (
        <span
          key={i}
          className={`w-[18px] origin-bottom border-[3px] border-[#17100b] ${reverse ? 'bg-tomato' : 'bg-[#ffd36b]'} ${playing ? 'animate-eq' : ''}`}
          style={{
            height: `${Math.round(h * 76)}px`,
            transform: playing ? undefined : 'scaleY(0.25)',
            animationDelay: `${-i * 0.13}s`,
          }}
        />
      ))}
    </div>
  )
}

function Hints({ hints }) {
  const items = [
    hints?.category && ['Category', hints.category],
    hints?.year && ['Year', hints.year],
    hints?.hint && ['Clue', hints.hint],
  ].filter(Boolean)
  if (!items.length) return null
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {items.map(([label, val]) => (
        <div key={label} className="animate-pop border-[4px] border-[#17100b] bg-chalk px-5 py-1.5 text-[24px] font-extrabold text-[#17100b] shadow-[4px_4px_0_#081216]">
          <span className="mr-2 text-[#145c63] uppercase">{label}:</span>{val}
        </div>
      ))}
    </div>
  )
}

function Podium({ player, active, leading, tried, count }) {
  const { hex, ink } = paint(player.color)
  const score = useCountUp(player.score, 400)
  const width = count === 2 ? 'w-[340px]' : count === 3 ? 'w-[320px]' : 'w-[290px]'
  const badge = active ? 'Answering!' : leading ? 'Leading Bid' : tried ? 'Tried' : null
  return (
    <div className={`relative flex ${width} flex-col border-[6px] border-[#17100b] bg-[#0e323a] shadow-[6px_6px_0_#081216] transition-all duration-200 ${active ? 'animate-pulse-glow -translate-y-2' : ''} ${tried ? 'opacity-55 saturate-50' : ''}`}>
      <ScorePop value={player.score} />
      <div className="flex items-center gap-2 border-b-[5px] border-[#17100b] px-3 py-1.5" style={{ background: hex, color: ink }}>
        <div className="-my-3 shrink-0"><Person seed={player.seed} size={50} hop={active} /></div>
        <div className="min-w-0 flex-1 truncate font-sign text-[28px] leading-tight">{player.name}</div>
        {badge && (
          <span className={`shrink-0 border-[3px] border-[#17100b] px-2 py-0.5 text-[18px] leading-none font-extrabold ${active || leading ? 'animate-pop bg-mustard text-[#17100b]' : 'bg-[#17100b] text-chalk'}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="flex flex-1 items-center justify-center bg-[#081d22] px-3 font-sign text-[52px] leading-none text-[#ffd36b] tabular-nums">
        {score}
      </div>
    </div>
  )
}

function IntroCard({ v }) {
  return (
    <div className="flex h-full animate-drop flex-col items-center justify-center border-[8px] border-[#17100b] bg-[#145c63] text-center shadow-[12px_14px_0_#081216]">
      <div className="mb-4 border-[4px] border-[#17100b] bg-mustard px-6 py-1 text-[30px] font-extrabold text-[#17100b]">
        {MODE_BADGE[v.mode] ?? 'Music Showdown'}
      </div>
      <div className="font-sign text-[132px] leading-[1.06] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]">
        Song {v.round + 1}
      </div>
      <div className="mt-4 text-[40px] font-extrabold text-chalk">
        of {v.totalRounds} · Get ready!
      </div>
    </div>
  )
}

function BiddingCard({ v }) {
  const leader = v.players[v.bid.bidder]
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 border-[8px] border-[#17100b] bg-[#145c63] px-10 text-center shadow-[12px_14px_0_#081216]">
      <div className="border-[5px] border-[#17100b] bg-mustard px-6 py-1 font-sign text-[34px] text-[#17100b]">
        Bid-a-Note!
      </div>
      <Hints hints={v.hints} />
      <div className="animate-stamp border-[8px] border-[#17100b] bg-[#081d22] px-12 py-4 shadow-[8px_8px_0_#17100b]">
        <div className="text-[28px] font-bold text-chalk">I can name that tune in</div>
        <div className="font-sign text-[118px] leading-none text-[#ffd36b]">{v.bid.sec}s</div>
      </div>
      {leader && (
        <div className="border-[5px] border-[#17100b] px-8 py-2 text-[36px] font-extrabold"
          style={{ background: paint(leader.color).hex, color: paint(leader.color).ink }}>
          Leading bid: {leader.name}
        </div>
      )}
    </div>
  )
}

function ActivePlayCard({ v, at, muted }) {
  const isReverse = v.playback.mode === 'reverse' || (v.mode === 'reverse' && v.phase !== 'reveal')
  const isLyricsMode = v.mode === 'lyrics'
  const isContinueMode = v.mode === 'continue'
  const activePlayer = v.answering !== null ? v.players[v.answering] : null

  return (
    <div className={`relative flex h-full flex-col border-[8px] border-[#17100b] bg-[#11494f] p-7 text-center shadow-[12px_14px_0_#081216] ${isReverse ? 'ring-8 ring-tomato/55' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className={`border-[4px] border-[#17100b] px-5 py-1 font-sign text-[28px] leading-none ${isReverse ? 'bg-tomato text-chalk' : 'bg-mustard text-[#17100b]'}`}>
          {MODE_BADGE[v.mode]}
        </div>
        <div className="border-[4px] border-[#17100b] bg-[#081d22] px-5 py-1 text-[26px] leading-none font-extrabold text-chalk">
          Song {v.round + 1} / {v.totalRounds}
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
        {isContinueMode && v.lyrics ? (
          <div className="flex max-w-[1260px] flex-col items-center gap-6">
            <div className="border-[5px] border-[#17100b] bg-[#081d22] px-8 py-4 text-[48px] leading-tight font-extrabold text-chalk">
              &ldquo;{v.lyrics.beforeLine}&rdquo;
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {(v.lyrics.blankSlots ?? []).map((slot, i) => (
                <span key={i} className="inline-flex h-[70px] min-w-[100px] items-center justify-center border-[5px] border-dashed border-[#ffd36b] bg-[#0b262c] px-4 font-sign text-[34px] text-[#ffd36b]">
                  {slot}
                </span>
              ))}
            </div>
            <p className="text-[28px] font-bold text-[#ffd36b]">Sing the missing words when the music stops!</p>
          </div>
        ) : isLyricsMode && v.lyrics ? (
          <div className="flex w-full max-w-[1180px] flex-col gap-3">
            {(v.lyrics.shownLyrics ?? []).map((line, i) => (
              <div key={i} className="animate-pop border-[5px] border-[#17100b] bg-[#081d22] px-8 py-3 font-extrabold leading-tight text-chalk"
                style={{ fontSize: fit(line, [[36, 46], [56, 38], [999, 32]]) }}>
                &ldquo;{line}&rdquo;
              </div>
            ))}
            {v.lyrics.shownLyrics.length < v.lyrics.totalLyrics && (
              <div className="text-[24px] font-bold text-[#ffd36b]">
                Line {v.lyrics.shownLyrics.length} of {v.lyrics.totalLyrics}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-10">
            <Vinyl playing={v.playback.playing} reverse={isReverse} />
            <div className="flex flex-col items-start gap-5 text-left">
              <div className="font-sign text-[58px] leading-none text-[#ffd36b] [text-shadow:5px_5px_0_#17100b]">
                {v.phase === 'bid_play' ? `Playing ${v.bid.sec}s!` : isReverse ? 'Backwards Clip!' : (v.playback.playing ? 'Now Playing…' : 'Listen & Buzz!')}
              </div>
              <Equalizer playing={v.playback.playing} reverse={isReverse} />
              {isReverse && (
                <div className="border-[4px] border-[#17100b] bg-tomato px-4 py-1 text-[24px] font-extrabold text-chalk">
                  Audio is reversed! Hear the original on reveal.
                </div>
              )}
            </div>
          </div>
        )}

        <Hints hints={v.hints} />
      </div>

      {/* Footer status */}
      <div className="flex min-h-[100px] items-center justify-center gap-6">
        {v.phase === 'play' && (
          <div className="animate-pulse-glow border-[5px] border-[#17100b] bg-mustard px-8 py-2 font-sign text-[38px] leading-none text-[#17100b]">
            ★ Buzz In to Answer!
          </div>
        )}
        {(v.phase === 'answer' || v.phase === 'bid_play') && activePlayer && (
          <div className="animate-pop border-[5px] border-[#17100b] px-8 py-2 font-sign text-[38px] leading-none"
            style={{ background: paint(activePlayer.color).hex, color: paint(activePlayer.color).ink }}>
            {activePlayer.name}’s guess?
          </div>
        )}
        {v.clock && <Clock clock={v.clock} at={at} size={100} muted={muted} />}
      </div>
    </div>
  )
}

function RevealCard({ v }) {
  const r = v.reveal
  const res = v.lastResult
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 border-[8px] border-[#17100b] bg-[#145c63] px-10 text-center shadow-[12px_14px_0_#081216]">
      <div className="border-[4px] border-[#17100b] bg-mustard px-6 py-1 text-[26px] font-extrabold text-[#17100b] uppercase">
        {r.category} {r.year ? `· ${r.year}` : ''}
      </div>
      <div className="animate-stamp border-[8px] border-[#17100b] bg-chalk px-12 py-6 shadow-[10px_10px_0_#17100b]">
        <div className="font-sign leading-[1.08] text-[#17100b]" style={{ fontSize: fit(r.title, [[18, 72], [30, 56], [999, 44]]) }}>
          {r.title}
        </div>
        <div className="mt-2 text-[38px] font-extrabold text-[#145c63]">
          {r.artist}
        </div>
      </div>
      {v.mode === 'continue' && r.blankLine && (
        <div className="border-[5px] border-[#17100b] bg-[#081d22] px-8 py-2 text-[34px] font-extrabold text-[#ffd36b]">
          &ldquo;{r.blankLine}&rdquo;
        </div>
      )}
      {res && (
        <div className={`animate-pop border-[5px] border-[#17100b] px-7 py-2 text-[34px] font-extrabold text-chalk ${res.correct ? 'bg-bottle' : 'bg-tomato'}`}>
          {res.correct
            ? `${v.players[res.player]?.name} gets +${res.delta}${res.bonus ? ' (with Artist Bonus!)' : '!'}`
            : `${v.players[res.player]?.name} missed`}
        </div>
      )}
    </div>
  )
}

function Champions({ v }) {
  const winners = v.champions.map((i) => v.players[i])
  const title = winTitle(winners)
  const crowd = isCrowd(v.players.length)
  const ranked = rankByScore(v.players, v.champions, (n) => n)
  return (
    <div className="flex h-full flex-col items-center justify-center border-[8px] pt-4 border-[#17100b] bg-[#145c63] px-10 text-center shadow-[12px_14px_0_#081216]">
      <div className="mb-2 border-[4px] border-[#17100b] bg-mustard px-6 py-1 text-[28px] font-extrabold text-[#17100b] uppercase">
        ★ Videoke Champion{winners.length > 1 ? 's' : ''} ★
      </div>
      <h1 className="animate-stamp font-sign leading-[1.08] text-[#ffd36b] [text-shadow:7px_7px_0_#17100b]"
        style={{ fontSize: fit(title, [[14, 118], [22, 86], [999, 64]]) }}>
        {title}
      </h1>
      <div className="mt-5 flex justify-center gap-6">
        {winners.slice(0, 8).map((w, i) => <Person key={w.name + i} seed={w.seed} size={108} hop style={{ animationDelay: `${i * 0.18}s` }} />)}
      </div>
      {crowd ? <div className="mt-4 flex min-h-0 w-full flex-1 flex-col pb-4"><RankGrid items={ranked} /></div> : <ol className="mt-4 flex w-full max-w-[920px] flex-col gap-2">
        {ranked.map((r) => (
          <li key={r.key} className={`flex items-center border-[5px] border-[#17100b] px-5 py-1.5 text-[32px] font-extrabold ${r.best ? 'bg-mustard text-[#17100b]' : 'bg-chalk text-[#17100b]'}`}>
            <span className="w-12 text-left font-sign">{r.rank}.</span>
            <span className="truncate">{r.name}</span>
            <span className="ml-auto font-sign tabular-nums">{r.value}</span>
          </li>
        ))}
      </ol>}
    </div>
  )
}

function CrowdScores({ v }) {
  const answering = v.phase === 'answer' || v.phase === 'bid_play'
  return (
    <ScoreWall bg="#081d22" players={v.players.map((p, i) => ({
      name: p.name, color: p.color, text: p.score, negative: p.score < 0,
      tone: (answering && v.answering === i) || (v.phase === 'bidding' && v.bid.bidder === i) ? 'on' : null,
      dim: v.phase === 'play' && v.tried.includes(i),
    }))} />
  )
}

export function TuneBoard({ view: v, at, muted }) {
  const crowd = isCrowd(v.players.length)
  return (
    <>
      <div className={`absolute top-[28px] right-[40px] left-[40px] ${v.phase === 'over' && crowd ? 'h-[836px]' : 'h-[632px]'}`}>
        {v.phase === 'intro' && <IntroCard v={v} />}
        {v.phase === 'bidding' && <Enter move="slide" className="h-full"><BiddingCard v={v} /></Enter>}
        {['play', 'bid_play', 'answer'].includes(v.phase) && <Enter key={v.round} move="slide" className="h-full"><ActivePlayCard v={v} at={at} muted={muted} /></Enter>}
        {v.phase === 'reveal' && v.reveal && <Enter move="zoom" className="h-full"><RevealCard v={v} /></Enter>}
        {v.phase === 'over' && <Champions v={v} />}
      </div>
      {v.phase !== 'over' && crowd && <CrowdScores v={v} />}
      {v.phase !== 'over' && !crowd && (
        <div className="absolute right-[40px] bottom-[20px] left-[40px] flex h-[196px] justify-center gap-6">
          {v.players.map((p, i) => (
            <Podium
              key={i}
              player={p}
              active={(v.phase === 'answer' || v.phase === 'bid_play') && v.answering === i}
              leading={v.phase === 'bidding' && v.bid.bidder === i}
              tried={v.phase === 'play' && v.tried.includes(i)}
              count={v.players.length}
            />
          ))}
        </div>
      )}
    </>
  )
}

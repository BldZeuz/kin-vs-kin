import { useCallback, useEffect, useState } from 'react'
import { paint } from '../components/palette.js'
import { inSongGroups } from '../data/songGroups.js'
import { BUILT_IN_SONGS, drawTuneDeck, songKey, TUNE_HISTORY, TUNE_MODES, tuneModeById } from '../data/tuneSongs.js'
import { lyricCut } from '../game/lyricSync.js'
import { currentSong, tuneChampions } from '../game/tune.js'
import { getUsed, markUsedIds } from './history.js'
import { readLocalSaved, saveSong } from './savedSongs.js'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock, NumberField } from './ui.jsx'

const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
const onControl = () => Boolean(document.activeElement?.closest('button, a, summary'))
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const fmtSec = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return '0:00'
  const m = Math.floor(n / 60)
  const r = Math.round((n - m * 60) * 10) / 10
  const whole = Math.floor(r)
  const dec = Math.round((r - whole) * 10)
  return `${m}:${String(whole).padStart(2, '0')}${dec ? `.${dec}` : ''}`
}

function ScoreStrip({ t }) {
  return (
    <div className="grid grid-cols-2 gap-0 border-4 border-bark bg-white sm:flex">
      {t.players.map((p, i) => {
        const { hex, ink } = paint(p.color)
        const isAns = (t.phase === 'answer' || t.phase === 'bid_play') && t.answering === i
        const isBid = t.phase === 'bidding' && t.bid.bidder === i
        const isTried = t.phase === 'play' && t.tried.includes(i)
        return (
          <div key={i} className={`flex min-w-0 flex-1 items-center justify-between gap-2 border-bark px-4 py-2 ${i > 0 ? 'sm:border-l-4' : ''} ${isTried ? 'opacity-50' : ''}`}
            style={{ background: hex, color: ink }}>
            <div className="min-w-0">
              <div className="truncate text-lg font-extrabold">{p.name}</div>
              <div className="text-xs font-bold">{isAns ? 'Answering!' : isBid ? `Bid: ${t.bid.sec}s` : isTried ? 'Tried' : `Key ${i + 1}`}</div>
            </div>
            <div className="font-sign text-3xl leading-none tabular-nums">{p.score}</div>
          </div>
        )
      })}
    </div>
  )
}

// Songs for the rest of this game that the other mini-game can use.
function upcomingFor(t, mode) {
  const from = t.phase === 'intro' ? t.round : t.round + 1
  const heard = new Set(t.songs.slice(0, from).map(songKey))
  const { source = 'all', allowRepeats = false, groups } = t.config ?? {}
  const isNew = (s) => !heard.has(songKey(s)) && inSongGroups(s, groups)
  const own = [...t.songs.slice(from).filter((s) => s.kind !== 'synth'), ...readLocalSaved()]
  return drawTuneDeck({
    mode,
    count: t.songs.length - from,
    customSongs: source === 'builtin' ? [] : own.filter(isNew),
    pool: source === 'mine' ? [] : BUILT_IN_SONGS.filter(isNew),
    usedIds: getUsed(TUNE_HISTORY[mode]),
    allowRepeats,
  })
}

function Corrections({ t, song, dispatch }) {
  const [noSongs, setNoSongs] = useState(null)
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const [hint, setHint] = useState('')

  return (
    <details className="mt-5 border-4 border-bark bg-white px-4 py-3">
      <summary className="text-xl font-bold">Fix something &amp; host controls</summary>
      <div className="mt-4 space-y-5">
        <div>
          <h3 className="mb-2 text-lg font-bold">Adjust scores</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {t.players.map((p, i) => (
              <div key={i} className="flex items-center gap-2 border-2 border-bark/40 px-2 py-1.5">
                <b className="min-w-0 flex-1 truncate">{p.name}</b>
                <Btn onClick={() => dispatch({ type: 'T_ADJUST_SCORE', player: i, delta: -50 })}>−50</Btn>
                <NumberField aria-label={`Score for ${p.name}`} className="w-20 text-right" value={p.score}
                  onCommit={(score) => dispatch({ type: 'T_ADJUST_SCORE', player: i, score })} />
                <Btn onClick={() => dispatch({ type: 'T_ADJUST_SCORE', player: i, delta: 50 })}>+50</Btn>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-lg font-bold">Switch mini-game mode</h3>
          <div className="flex flex-wrap gap-2">
            {TUNE_MODES.map((m) => (
              <Btn key={m.id} look={t.mode === m.id ? 'yes' : 'plain'} onClick={() => {
                if (m.id === t.mode) return
                const songs = upcomingFor(t, m.id)
                const needed = t.phase === 'intro' || t.round + 1 < t.songs.length
                setNoSongs(needed && !songs.length ? m.name : null)
                if (!needed || songs.length) dispatch({ type: 'T_SET_MODE', mode: m.id, songs })
              }}>
                {m.short}
              </Btn>
            ))}
          </div>
          {noSongs && <p className="mt-2 font-bold text-tomato" role="alert">No new songs left for {noSongs}. Press History to start its list over.</p>}
        </div>

        {song && (
          <div className="space-y-2 border-t-2 border-bark/20 pt-3">
            <h3 className="text-lg font-bold">Edit current song</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={small} placeholder={song.title} value={title} onChange={(e) => setTitle(e.target.value)} />
              <input className={small} placeholder={song.artist} value={artist} onChange={(e) => setArtist(e.target.value)} />
              <input className={`${small} sm:col-span-2`} placeholder={song.hint || 'Hint'} value={hint} onChange={(e) => setHint(e.target.value)} />
            </div>
            <Btn look="yes" onClick={() => { dispatch({ type: 'T_EDIT_SONG', patch: { title, artist, hint } }); setTitle(''); setArtist(''); setHint('') }}>
              Save song edit
            </Btn>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t-2 border-bark/20 pt-3">
          {t.phase !== 'over' && <Btn onClick={() => dispatch({ type: 'T_SKIP_SONG' })}>Skip to next song</Btn>}
          {t.phase !== 'over' && <Btn onClick={() => dispatch({ type: 'T_FINISH' })}>End &amp; show champion</Btn>}
        </div>
      </div>
    </details>
  )
}

export function HostTune({ state, buzzers, code, dispatch, onReplay }) {
  const t = state.tune
  const song = currentSong(t)
  const modeInfo = tuneModeById(t.mode)
  const expire = useCallback(() => dispatch({ type: 'T_TIMEUP' }), [dispatch])
  const canAudio = Boolean(song && song.kind !== 'external')
  const cut = lyricCut(song)
  const champs = tuneChampions(t)

  // A song counts as played once its round starts, for this mini-game only.
  const heard = song && !['intro', 'over'].includes(t.phase) ? songKey(song) : null
  useEffect(() => { if (heard) markUsedIds(TUNE_HISTORY[t.mode], [heard]) }, [heard, t.mode])

  // A corrected stop point is kept for the next game too.
  const stopSec = song?.continueStopSec
  useEffect(() => {
    const saved = song && readLocalSaved().find((s) => s.id === song.id)
    if (saved && song.cutChecked && stopSec !== saved.continueStopSec) {
      saveSong(code, { ...saved, continueStartSec: song.continueStartSec, continueStopSec: stopSec, cutChecked: true })
    }
  }, [code, song, stopSec])

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing() || document.querySelector('dialog[open]')) return
      const k = e.key.toLowerCase()
      if (t.phase === 'play' && ['1', '2', '3', '4'].includes(k)) {
        const idx = Number(k) - 1
        if (idx < t.players.length) dispatch({ type: 'T_BUZZ', player: idx })
      } else if ((t.phase === 'answer' || t.phase === 'bid_play') && !onControl()) {
        if (k === 'r') dispatch({ type: 'T_JUDGE', correct: true })
        else if (k === 'w') dispatch({ type: 'T_JUDGE', correct: false })
      } else if (k === ' ' && canAudio && ['play', 'bid_play', 'reveal'].includes(t.phase)) {
        e.preventDefault()
        dispatch(t.playback.playing ? { type: 'T_STOP_PLAY' } : { type: 'T_PLAY_CLIP', reverse: t.phase !== 'reveal' && t.mode === 'reverse' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <ScoreStrip t={t} />
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <section className="border-4 border-bark bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b-2 border-bark/20 pb-3">
              <span className="font-sign text-2xl text-[#145c63]">{modeInfo.name}</span>
              <span className="font-bold text-bark/80">Song {Math.min(t.round + 1, t.songs.length)} of {t.songs.length}</span>
            </div>

            {song && t.phase !== 'over' && (
              <div className="mb-4 border-4 border-bark bg-bottle px-4 py-2.5 text-chalk">
                <span className="text-xs font-bold tracking-wide text-[#ffd36b] uppercase">
                  Answer (host eyes only) · {song.source === 'itunes' ? 'iTunes 30s clip' : song.uploaded ? 'Uploaded audio' : song.kind === 'youtube' ? 'YouTube audio' : song.kind === 'file' ? 'public/songs/ audio' : song.kind === 'synth' ? 'Built-in synth' : 'External speaker'}
                </span>
                <div className="text-2xl font-extrabold">{song.title} <span className="font-bold text-chalk/85">— {song.artist}</span></div>
                {t.mode === 'continue' && song.blankLine && (
                  <div className="mt-1 text-base font-bold text-[#ffd36b]">Missing line: &ldquo;{song.blankLine}&rdquo;</div>
                )}
                {song.hint && <div className="mt-0.5 text-sm text-chalk/80">Hint: {song.hint}</div>}
              </div>
            )}

            {t.phase === 'intro' && (
              <div className="space-y-4">
                <h2 className="text-2xl font-extrabold">Ready for Song {t.round + 1}?</h2>
                <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'T_START_ROUND' })}>
                  {t.mode === 'bid' ? 'Open Bid-a-Note' : t.mode === 'reverse' ? 'Play Backwards Clip!' : t.mode === 'continue' ? (cut ? 'Play up to the missing line' : 'Show Lyric Blank') : t.mode === 'lyrics' ? 'Show First Lyric Line' : 'Play Clip & Start'}
                </Btn>
              </div>
            )}

            {t.phase === 'bidding' && (
              <div className="space-y-4">
                <p className="text-xl font-extrabold">Current bid: <b>{t.players[t.bid.bidder]?.name}</b> at <b>{t.bid.sec}s</b></p>
                <div className="flex flex-wrap gap-2">
                  {[10, 8, 7, 6, 5, 4, 3, 2, 1].filter((s) => s <= t.bidMax).map((s) => (
                    <Btn key={s} look={t.bid.sec === s ? 'yes' : 'plain'} disabled={s > t.bid.sec}
                      onClick={() => dispatch({ type: 'T_BID', player: t.bid.bidder, sec: s })}>
                      {s}s
                    </Btn>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {t.players.map((p, i) => (
                    <button key={i} type="button" onClick={() => dispatch({ type: 'T_BID', player: i, sec: Math.max(1, t.bid.sec - (i === t.bid.bidder ? 0 : 1)) })}
                      style={{ background: paint(p.color).hex, color: paint(p.color).ink }}
                      className={`border-4 border-bark px-2 py-2 font-extrabold ${t.bid.bidder === i ? 'ring-4 ring-mustard' : ''}`}>
                      {p.name} bids lower
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'T_LOCK_BID' })}>
                    Name That Tune! (Play {t.bid.sec}s)
                  </Btn>
                  <Btn onClick={() => dispatch({ type: 'T_HINT' })} disabled={t.hintsShown >= 3}>Reveal Hint ({t.hintsShown}/3)</Btn>
                  <Btn onClick={() => dispatch({ type: 'T_REVEAL' })}>Give up &amp; reveal</Btn>
                </div>
              </div>
            )}

            {(t.phase === 'play' || t.phase === 'bid_play' || t.phase === 'answer') && (
              <div className="space-y-4">
                {t.clock && (
                  <div className="flex flex-wrap items-center gap-3">
                    <HostClock clock={t.clock} dispatch={dispatch} onExpire={expire} />
                    <Btn onClick={() => dispatch({ type: 'T_ADD_TIME', seconds: 10 })}>+10 seconds</Btn>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {canAudio && (
                    <>
                      <Btn look={t.playback.playing ? 'plain' : 'yes'} onClick={() => dispatch({ type: 'T_PLAY_CLIP', reverse: t.mode === 'reverse' })}>
                        {t.mode === 'reverse'
                          ? '↺ Replay Reversed'
                          : t.mode === 'continue'
                            ? (cut ? `▶ Play again up to the line (${fmtSec(cut.start)} → ${fmtSec(cut.stop)})` : '▶ Play Song (stop manually)')
                            : '▶ Play / Replay Clip'}
                      </Btn>
                      {t.playback.playing && <Btn onClick={() => dispatch({ type: 'T_STOP_PLAY' })}>■ Stop</Btn>}
                    </>
                  )}
                  {t.mode === 'lyrics' && t.phase === 'play' && (
                    <Btn look="main" disabled={t.lyricStep >= (song?.lyrics?.length ?? 0)} onClick={() => dispatch({ type: 'T_NEXT_LYRIC' })}>
                      Next lyric line ({t.lyricStep}/{song?.lyrics?.length ?? 0})
                    </Btn>
                  )}
                  <Btn disabled={t.hintsShown >= 3} onClick={() => dispatch({ type: 'T_HINT' })}>
                    Reveal Hint ({t.hintsShown}/3)
                  </Btn>
                  <Btn onClick={() => dispatch({ type: 'T_REVEAL' })}>Show answer</Btn>
                </div>
                {t.mode === 'continue' && canAudio && cut && (
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    Stops in the wrong place?
                    <Btn onClick={() => dispatch({ type: 'T_SHIFT_CUT', delta: -0.5 })}>Stop ½s earlier</Btn>
                    <Btn onClick={() => dispatch({ type: 'T_SHIFT_CUT', delta: 0.5 })}>Stop ½s later</Btn>
                  </div>
                )}
                {t.mode === 'continue' && canAudio && !cut && (
                  <p className="text-xs font-bold text-bark/75">
                    This song has no stop point yet, so press Stop yourself. To fix it, use Edit on the song in setup.
                  </p>
                )}

                {t.phase === 'play' && (
                  <div>
                    {buzzers.some(Boolean) && (
                      <p className="mb-2 text-sm font-bold text-bark/80">
                        Phone buzzers live ({buzzers.filter(Boolean).length} of {t.players.length} connected). Keys 1–{t.players.length} also buzz!
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {t.players.map((p, i) => {
                        const tried = t.tried.includes(i)
                        return (
                          <button key={i} type="button" disabled={tried} onClick={() => dispatch({ type: 'T_BUZZ', player: i })}
                            style={{ background: tried ? '#ccc' : paint(p.color).hex, color: tried ? '#555' : paint(p.color).ink }}
                            className="border-4 border-bark px-3 py-3 text-center font-extrabold shadow-[4px_4px_0_#2e1d14] active:translate-1 active:shadow-none disabled:opacity-50 disabled:shadow-none">
                            <div className="truncate text-xl">{p.name}</div>
                            <div className="text-xs">{tried ? 'Already tried' : `Buzz (Key ${i + 1})`}</div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {(t.phase === 'answer' || t.phase === 'bid_play') && t.answering !== null && (
                  <div className="space-y-3 border-t-2 border-bark/20 pt-3">
                    <h2 className="text-2xl font-extrabold">{t.players[t.answering]?.name} is guessing:</h2>
                    <div className="flex flex-wrap gap-3">
                      <Btn autoFocus look="yes" big onClick={() => dispatch({ type: 'T_JUDGE', correct: true })}>
                        ✓ Right (+{t.mode === 'bid' ? t.points * 2 : t.points}) · Key R
                      </Btn>
                      {t.artistBonus > 0 && (
                        <Btn look="yes" big onClick={() => dispatch({ type: 'T_JUDGE', correct: true, bonus: true })}>
                          ★ +Artist Bonus (+{(t.mode === 'bid' ? t.points * 2 : t.points) + t.artistBonus})
                        </Btn>
                      )}
                      <Btn look="main" big onClick={() => dispatch({ type: 'T_JUDGE', correct: false })}>
                        ✕ Wrong · Key W
                      </Btn>
                    </div>
                  </div>
                )}
              </div>
            )}

            {t.phase === 'reveal' && (
              <div className="space-y-4">
                {t.lastResult && (
                  <p className={`border-4 border-bark px-4 py-2 text-xl font-extrabold text-chalk ${t.lastResult.correct ? 'bg-bottle' : 'bg-tomato'}`}>
                    {t.lastResult.correct
                      ? `${t.players[t.lastResult.player]?.name} earned +${t.lastResult.delta} pts!`
                      : `${t.players[t.lastResult.player]?.name} missed.`}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  {canAudio && t.mode === 'continue' && cut && (
                    <Btn look="yes" big onClick={() => dispatch({ type: 'T_PLAY_CLIP', reverse: false, fromBlank: true })}>
                      ▶ Play the missing line again
                    </Btn>
                  )}
                  {canAudio && (
                    <Btn look="yes" big onClick={() => dispatch({ type: 'T_PLAY_CLIP', reverse: false, full: true })}>
                      ▶ Play Original Forward
                    </Btn>
                  )}
                  <Btn autoFocus look="main" big onClick={() => dispatch({ type: 'T_NEXT' })}>
                    {t.round + 1 < t.songs.length ? `Next song (${t.round + 2}/${t.songs.length})` : 'Show final champion'}
                  </Btn>
                </div>
              </div>
            )}

            {t.phase === 'over' && (
              <div className="py-4">
                <h1 className="font-sign text-4xl text-[#145c63]">
                  {champs.length > 1 ? `${champs.map((i) => t.players[i].name).join(' & ')} tie!` : `${t.players[champs[0]]?.name} wins!`}
                </h1>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Btn autoFocus look="main" big onClick={() => onReplay(t.config)}>Play again</Btn>
                  <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to all games</Btn>
                </div>
              </div>
            )}
          </section>
          <Corrections t={t} song={song} dispatch={dispatch} />
        </div>
        <aside>
          <TvPreview state={state} />
        </aside>
      </div>
    </div>
  )
}

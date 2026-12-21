import { useEffect, useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { BUILT_IN_SONGS, drawTuneDeck, isEligibleForMode, TUNE_MODES } from '../data/tuneSongs.js'
import { getUsed, markUsedIds } from './history.js'
import { Btn, NumberField } from './ui.jsx'

const COLORS = Object.keys(FAMILY_COLORS)
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const newPlayer = (i) => ({ name: '', color: COLORS[i % COLORS.length], seed: i + 1 })
const blankCustom = { title: '', artist: '', category: '', hint: '', beforeLine: '', blankLine: '', lyricsText: '' }

const defaults = () => ({
  players: [newPlayer(0), newPlayer(1), newPlayer(2)],
  mode: 'classic',
  source: 'all',
  rounds: 8,
  points: 100,
  artistBonus: 50,
  clipSec: 15,
  turnSec: 12,
  bidMax: 10,
  customSongs: [],
})

export function TuneSetup({ dispatch, initialConfig, code, back }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.players) ? initialConfig : defaults()))
  const [fileSongs, setFileSongs] = useState([])
  const [draft, setDraft] = useState(blankCustom)
  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  useEffect(() => {
    if (!code) return
    fetch('/api/songs', { headers: { 'x-host-code': code } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setFileSongs(Array.isArray(d?.songs) ? d.songs : []))
      .catch(() => {})
  }, [code])

  const editPlayer = (i, p) => patch({ players: cfg.players.map((x, n) => (n === i ? { ...x, ...p } : x)) })
  const addPlayer = () => { if (cfg.players.length < 4) patch({ players: [...cfg.players, newPlayer(cfg.players.length)] }) }
  const removePlayer = (i) => { if (cfg.players.length > 2) patch({ players: cfg.players.filter((_, n) => n !== i) }) }

  const addCustom = () => {
    if (!draft.title.trim()) return
    const lyrics = draft.lyricsText.split('\n').map((l) => l.trim()).filter(Boolean)
    const item = {
      id: `custom-${Date.now()}`,
      kind: 'external',
      title: draft.title.trim(),
      artist: draft.artist.trim() || 'Unknown Artist',
      year: '',
      category: draft.category.trim() || 'Host Pick',
      hint: draft.hint.trim(),
      beforeLine: draft.beforeLine.trim(),
      blankLine: draft.blankLine.trim(),
      lyrics,
    }
    patch({ customSongs: [...cfg.customSongs, item] })
    setDraft(blankCustom)
  }

  const basePool = cfg.source === 'files' ? fileSongs
    : cfg.source === 'builtin' ? BUILT_IN_SONGS
      : [...fileSongs, ...BUILT_IN_SONGS]
  const eligibleCount = [...basePool, ...cfg.customSongs].filter((s) => isEligibleForMode(s, cfg.mode)).length
  const canStart = eligibleCount > 0

  const start = (e) => {
    e.preventDefault()
    if (!canStart) return
    const deck = drawTuneDeck({
      pool: basePool,
      mode: cfg.mode,
      count: cfg.rounds,
      usedIds: getUsed('tune'),
      customSongs: cfg.customSongs,
    })
    const builtInIds = deck.map((s) => s.id).filter((id) => !id.startsWith('custom-'))
    if (builtInIds.length) markUsedIds('tune', builtInIds)
    dispatch({
      type: 'START_TUNE',
      players: cfg.players,
      mode: cfg.mode,
      songs: deck,
      points: cfg.points,
      artistBonus: cfg.artistBonus,
      clipSec: cfg.clipSec,
      turnSec: cfg.turnSec,
      bidMax: cfg.bidMax,
      config: cfg,
    })
  }

  return (
    <form onSubmit={start}>
      <h1 className="mb-6 font-sign text-5xl text-[#145c63]">Videoke Showdown</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        {/* Players */}
        <section className={panel}>
          <h2 className="font-sign text-3xl">Who&rsquo;s playing?</h2>
          <ol className="mt-3 space-y-3">
            {cfg.players.map((p, i) => (
              <li key={i} className="flex items-stretch border-2 border-bark">
                <button type="button" onClick={() => editPlayer(i, { seed: (p.seed % 10) + 1 })}
                  aria-label={`Change look of player ${i + 1}`}
                  className="flex w-16 shrink-0 items-end justify-center overflow-hidden border-r-2 border-bark"
                  style={{ background: FAMILY_COLORS[p.color].hex }}>
                  <span className="-mb-6"><Person seed={p.seed} size={50} /></span>
                </button>
                <div className="min-w-0 flex-1 p-2">
                  <input autoFocus={i === 0} className={`${small} w-full text-lg placeholder:font-medium placeholder:text-bark/60`}
                    maxLength={14} value={p.name} placeholder={`Player ${i + 1}`} aria-label={`Name of player ${i + 1}`}
                    onChange={(e) => editPlayer(i, { name: e.target.value })} />
                  <div className="mt-2 flex items-center gap-2" role="group" aria-label={`Color of player ${i + 1}`}>
                    {COLORS.map((c) => (
                      <button key={c} type="button" aria-pressed={p.color === c} aria-label={FAMILY_COLORS[c].label}
                        onClick={() => editPlayer(i, { color: c })}
                        className={`h-7 w-9 border-2 border-bark ${p.color === c ? 'outline-3 outline-offset-1 outline-bark' : ''}`}
                        style={{ background: FAMILY_COLORS[c].hex }} />
                    ))}
                    {cfg.players.length > 2 && (
                      <button type="button" className="ml-auto px-1 font-bold underline" onClick={() => removePlayer(i)}>Remove</button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          {cfg.players.length < 4 && <Btn className="mt-3" onClick={addPlayer}>Add a player</Btn>}
          <p className="mt-3 text-sm text-bark/80">Works with phone buzzers (/buzz) or keys 1–4.</p>
        </section>

        {/* Mini-game & Song Settings */}
        <div className="space-y-6">
          <section className={panel}>
            <h2 className="font-sign text-3xl">Pick your mini-game</h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {TUNE_MODES.map((m) => (
                <button key={m.id} type="button" aria-pressed={cfg.mode === m.id} onClick={() => patch({ mode: m.id })}
                  className={`border-4 border-bark p-3 text-left transition-colors ${cfg.mode === m.id ? 'bg-mustard shadow-[4px_4px_0_#2e1d14]' : 'bg-chalk hover:bg-mustard/35'}`}>
                  <div className="text-lg font-extrabold">{m.name}</div>
                  <div className="mt-0.5 text-sm leading-snug text-bark/85">{m.desc}</div>
                </button>
              ))}
            </div>
          </section>

          <section className={panel}>
            <h2 className="font-sign text-3xl">Songs &amp; scoring</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Song source">
              <span className="mr-1 font-bold">Source</span>
              {[
                ['all', `All (${fileSongs.length + BUILT_IN_SONGS.length})`],
                ['files', `public/songs/ (${fileSongs.length})`],
                ['builtin', `Built-in (${BUILT_IN_SONGS.length})`],
              ].map(([id, label]) => (
                <Btn key={id} look={cfg.source === id ? 'yes' : 'plain'} onClick={() => patch({ source: id })}>{label}</Btn>
              ))}
            </div>
            <p className="mt-2 text-sm font-bold text-bark/80">
              {eligibleCount} eligible song{eligibleCount === 1 ? '' : 's'} for <b>{TUNE_MODES.find((m) => m.id === cfg.mode)?.name}</b>.
              {fileSongs.length === 0 && ' Drop .mp3/.wav files in public/songs/ anytime.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="text-sm font-bold">Rounds
                <NumberField className="mt-1 w-full" min={1} max={30} value={cfg.rounds} onCommit={(rounds) => patch({ rounds })} />
              </label>
              <label className="text-sm font-bold">Points / song
                <NumberField className="mt-1 w-full" min={10} max={1000} value={cfg.points} onCommit={(points) => patch({ points })} />
              </label>
              <label className="text-sm font-bold">Artist bonus
                <NumberField className="mt-1 w-full" min={0} max={500} value={cfg.artistBonus} onCommit={(artistBonus) => patch({ artistBonus })} />
              </label>
              <label className="text-sm font-bold">Clip seconds
                <NumberField className="mt-1 w-full" min={3} max={60} value={cfg.clipSec} onCommit={(clipSec) => patch({ clipSec })} />
              </label>
            </div>
          </section>

          <details className="border-4 border-bark bg-white px-5 py-3">
            <summary className="text-xl font-bold">Add custom songs / Spotify / YouTube{cfg.customSongs.length > 0 && ` (${cfg.customSongs.length} added)`}</summary>
            <p className="my-2 text-sm">Play the song from your phone or Spotify while Block Party runs the TV visualizer, buzzers, and scoring — or paste lyrics for lyric modes.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={small} placeholder="Song title *" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              <input className={small} placeholder="Artist / singer" value={draft.artist} onChange={(e) => setDraft({ ...draft, artist: e.target.value })} />
              <input className={small} placeholder="Category / era (Hint 1)" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
              <input className={small} placeholder="Clue / hint (Hint 3)" value={draft.hint} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} />
              <input className={small} placeholder="Before line (Continue Lyrics)" value={draft.beforeLine} onChange={(e) => setDraft({ ...draft, beforeLine: e.target.value })} />
              <input className={small} placeholder="Missing words (Continue Lyrics)" value={draft.blankLine} onChange={(e) => setDraft({ ...draft, blankLine: e.target.value })} />
              <textarea className={`${small} sm:col-span-2`} rows={3} placeholder="Guess-by-Lyrics lines (one per line)" value={draft.lyricsText} onChange={(e) => setDraft({ ...draft, lyricsText: e.target.value })} />
            </div>
            <Btn className="mt-2" look="yes" disabled={!draft.title.trim()} onClick={addCustom}>Add song</Btn>
            {cfg.customSongs.length > 0 && (
              <ul className="mt-3 space-y-1">
                {cfg.customSongs.map((s) => (
                  <li key={s.id} className="flex items-center justify-between border-2 border-bark/25 px-2 py-1 text-sm">
                    <span className="truncate"><b>{s.title}</b> — {s.artist}</span>
                    <button type="button" className="font-bold underline" onClick={() => patch({ customSongs: cfg.customSongs.filter((x) => x.id !== s.id) })}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <Btn look="main" big type="submit" disabled={!canStart}>Start Videoke Showdown</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </form>
  )
}

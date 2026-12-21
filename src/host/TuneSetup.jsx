import { useEffect, useRef, useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { BUILT_IN_SONGS, drawTuneDeck, isEligibleForMode, TUNE_MODES } from '../data/tuneSongs.js'
import { getUsed, markUsedIds } from './history.js'
import { Btn, NumberField } from './ui.jsx'

const COLORS = Object.keys(FAMILY_COLORS)
const SAVED_KEY = 'kvk-saved-songs'
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const newPlayer = (i) => ({ name: '', color: COLORS[i % COLORS.length], seed: i + 1 })
const blankCustom = { title: '', artist: '', category: '', hint: '', beforeLine: '', blankLine: '', lyricsText: '' }
const blankYt = { url: '', youtubeId: '', title: '', artist: '', category: '', hint: '', startSec: 0, beforeLine: '', blankLine: '' }

const readLocalSaved = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY))
    return Array.isArray(raw) ? raw : []
  } catch { return [] }
}
const writeLocalSaved = (list) => {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)) } catch { /* ignore */ }
}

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
})

const SOURCE_BADGE = {
  itunes: ['iTunes 30s', 'bg-blue text-chalk'],
  upload: ['Upload', 'bg-mustard text-[#17100b]'],
  folder: ['public/songs', 'bg-mustard text-[#17100b]'],
  youtube: ['YouTube', 'bg-tomato text-chalk'],
  external: ['Custom', 'bg-bottle text-chalk'],
}

const parsePastedLines = (text) => String(text ?? '')
  .split(/\r?\n/)
  .map((l) => l.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
  .filter((l) => l.length >= 4 && !/^[([][^\])]+[)\]]$/.test(l))

function LyricsEditor({ song, onFetch, onSave, onClose }) {
  const [lines, setLines] = useState([])
  const [beforeLine, setBeforeLine] = useState(song.beforeLine || '')
  const [blankLine, setBlankLine] = useState(song.blankLine || '')
  const [guessLines, setGuessLines] = useState(Array.isArray(song.lyrics) ? song.lyrics : [])
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const runFetch = async () => {
    setBusy(true)
    setMsg('')
    const data = await onFetch(song.title, song.artist)
    setBusy(false)
    if (!data?.found) {
      setMsg('No lyrics found automatically. Paste the lyrics below to use the 1-click picker!')
      setPasteOpen(true)
      return
    }
    setLines(data.lines ?? [])
    if (!beforeLine) setBeforeLine(data.beforeLine || '')
    if (!blankLine) setBlankLine(data.blankLine || '')
    if (!guessLines.length) setGuessLines(data.lyrics ?? [])
    setMsg(`Found ${data.lines?.length ?? 0} lines via ${data.source}. Click any line below to customize!`)
  }

  const toggleGuess = (line) => {
    setGuessLines((prev) => (prev.includes(line)
      ? prev.filter((x) => x !== line)
      : prev.length < 6 ? [...prev, line] : prev))
  }

  const save = () => {
    onSave({
      ...song,
      beforeLine: beforeLine.trim(),
      blankLine: blankLine.trim(),
      lyrics: guessLines.map((l) => l.trim()).filter(Boolean),
    })
    onClose()
  }

  return (
    <div className="mt-2 space-y-3 border-4 border-bark bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-extrabold">
          Lyrics Picker: <span className="text-[#145c63]">{song.title}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Btn look="main" disabled={busy} onClick={runFetch}>{busy ? 'Fetching…' : 'Auto-fetch lyrics'}</Btn>
          <Btn onClick={() => setPasteOpen((x) => !x)}>Paste lyrics</Btn>
          <button type="button" className="px-2 text-xs font-bold underline" onClick={onClose}>Close</button>
        </div>
      </div>

      {msg && <p className="text-xs font-bold text-bottle">{msg}</p>}

      {pasteOpen && (
        <div className="space-y-2 border-2 border-bark bg-chalk p-2">
          <textarea className={`${small} w-full text-sm`} rows={4} placeholder="Paste full song lyrics here (one line per row)…"
            value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
          <Btn look="yes" onClick={() => {
            const parsed = parsePastedLines(pasteText)
            setLines(parsed)
            setPasteOpen(false)
            setMsg(`Loaded ${parsed.length} clickable lines!`)
          }}>Load lines</Btn>
        </div>
      )}

      {lines.length > 0 && (
        <ul className="max-h-56 divide-y divide-bark/15 overflow-auto border-2 border-bark bg-chalk text-xs">
          {lines.map((line, i) => {
            const isBefore = beforeLine === line
            const isBlank = blankLine === line
            const isGuess = guessLines.includes(line)
            return (
              <li key={`${i}-${line.slice(0, 12)}`}
                className={`flex items-center gap-1.5 px-2 py-1 ${isBlank ? 'bg-mustard/60' : isBefore ? 'bg-bottle/20' : ''}`}>
                <span className="min-w-0 flex-1 truncate font-bold" title={line}>{line}</span>
                <button type="button" disabled={i >= lines.length - 1}
                  onClick={() => { setBeforeLine(line); setBlankLine(lines[i + 1]) }}
                  className="shrink-0 border border-bark bg-white px-1.5 py-0.5 font-extrabold disabled:opacity-35">
                  Continue
                </button>
                <button type="button" onClick={() => toggleGuess(line)}
                  className={`shrink-0 border border-bark px-1.5 py-0.5 font-extrabold ${isGuess ? 'bg-bottle text-chalk' : 'bg-white'}`}>
                  {isGuess ? 'Guess ✓' : '+ Guess'}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold">Continue before line
          <input className={`${small} mt-0.5 w-full text-sm`} value={beforeLine} onChange={(e) => setBeforeLine(e.target.value)} />
        </label>
        <label className="text-xs font-bold">Continue missing words (blanked on TV)
          <input className={`${small} mt-0.5 w-full text-sm`} value={blankLine} onChange={(e) => setBlankLine(e.target.value)} />
        </label>
        <label className="text-xs font-bold sm:col-span-2">Guess-by-Lyrics lines ({guessLines.length} selected, one per line)
          <textarea className={`${small} mt-0.5 w-full text-sm`} rows={3}
            value={guessLines.join('\n')}
            onChange={(e) => setGuessLines(e.target.value.split('\n').slice(0, 8))} />
        </label>
      </div>

      <div className="flex gap-2">
        <Btn look="yes" onClick={save}>Save lyrics</Btn>
        <Btn onClick={onClose}>Cancel</Btn>
      </div>
    </div>
  )
}

export function TuneSetup({ dispatch, initialConfig, code, back }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.players) ? initialConfig : defaults()))
  const [tab, setTab] = useState('search')
  const [diskSongs, setDiskSongs] = useState([]) // folder + session uploads
  const [savedSongs, setSavedSongs] = useState(readLocalSaved) // persistent (Firestore + localStorage)
  const [savedCloud, setSavedCloud] = useState(false)

  // Search tab state
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchErr, setSearchErr] = useState('')
  const [previewId, setPreviewId] = useState(null)
  const [addingId, setAddingId] = useState(null)
  const [editingSongId, setEditingSongId] = useState(null)
  const previewAudio = useRef(null)

  // Upload tab state
  const [dragOver, setDragOver] = useState(false)
  const [uploadStart, setUploadStart] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const fileInput = useRef(null)

  // YouTube tab state
  const [yt, setYt] = useState(blankYt)
  const [ytBusy, setYtBusy] = useState(false)
  const [ytErr, setYtErr] = useState('')

  // Custom tab state
  const [draft, setDraft] = useState(blankCustom)

  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  useEffect(() => () => { previewAudio.current?.pause() }, [])

  useEffect(() => {
    if (!code) return
    const headers = { 'x-host-code': code }
    fetch('/api/songs', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDiskSongs(Array.isArray(d?.songs) ? d.songs : []))
      .catch(() => {})
    fetch('/api/saved-songs', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return
        setSavedCloud(Boolean(d.cloud))
        if (Array.isArray(d.songs) && d.songs.length) {
          setSavedSongs(d.songs)
          writeLocalSaved(d.songs)
        }
      })
      .catch(() => {})
  }, [code])

  const saveSongPersistent = async (song) => {
    const clean = { ...song }
    delete clean.previewUrl
    setSavedSongs((prev) => {
      const next = [clean, ...prev.filter((x) => x.id !== clean.id)]
      writeLocalSaved(next)
      return next
    })
    if (code) {
      fetch('/api/saved-songs', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-host-code': code },
        body: JSON.stringify(clean),
      }).catch(() => {})
    }
  }

  const removeSong = (song) => {
    if (song.uploaded) {
      setDiskSongs((prev) => prev.filter((x) => x.id !== song.id))
      if (code) fetch(`/api/songs/upload/${encodeURIComponent(song.id)}`, { method: 'DELETE', headers: { 'x-host-code': code } }).catch(() => {})
      return
    }
    setSavedSongs((prev) => {
      const next = prev.filter((x) => x.id !== song.id)
      writeLocalSaved(next)
      return next
    })
    if (code) fetch(`/api/saved-songs/${encodeURIComponent(song.id)}`, { method: 'DELETE', headers: { 'x-host-code': code } }).catch(() => {})
  }

  const togglePreview = (song) => {
    if (previewId === song.id) {
      previewAudio.current?.pause()
      setPreviewId(null)
      return
    }
    previewAudio.current?.pause()
    const a = new Audio(song.previewUrl || song.audioUrl)
    a.volume = 0.85
    a.onended = () => setPreviewId(null)
    a.play().catch(() => setPreviewId(null))
    previewAudio.current = a
    setPreviewId(song.id)
  }

  const doSearch = async () => {
    const q = query.trim()
    if (!q || !code) return
    setSearching(true)
    setSearchErr('')
    try {
      const res = await fetch(`/api/songs/search?q=${encodeURIComponent(q)}`, { headers: { 'x-host-code': code } })
      const data = await res.json()
      if (!res.ok) setSearchErr(data?.error || 'Search failed.')
      else {
        setResults(Array.isArray(data?.songs) ? data.songs : [])
        if (!data?.songs?.length) setSearchErr('No songs found. Try another title or artist.')
      }
    } catch {
      setSearchErr('Could not reach song search.')
    } finally {
      setSearching(false)
    }
  }

  const fetchLyricsFor = async (title, artist) => {
    if (!code || !title?.trim()) return null
    try {
      const res = await fetch(`/api/songs/lyrics?title=${encodeURIComponent(title.trim())}&artist=${encodeURIComponent((artist || '').trim())}`, {
        headers: { 'x-host-code': code },
      })
      return res.ok ? await res.json() : null
    } catch {
      return null
    }
  }

  const updateSavedOrUpload = (updated) => {
    if (updated.uploaded) {
      setDiskSongs((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))
      if (code) {
        fetch(`/api/songs/upload/${encodeURIComponent(updated.id)}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', 'x-host-code': code },
          body: JSON.stringify({ beforeLine: updated.beforeLine, blankLine: updated.blankLine, lyrics: updated.lyrics }),
        }).catch(() => {})
      }
      return
    }
    saveSongPersistent(updated)
  }

  const addItunesSong = async (r) => {
    setAddingId(r.id)
    const lyr = await fetchLyricsFor(r.title, r.artist)
    const withLyrics = lyr?.found
      ? { ...r, beforeLine: lyr.beforeLine, blankLine: lyr.blankLine, lyrics: lyr.lyrics }
      : r
    await saveSongPersistent(withLyrics)
    setAddingId(null)
  }

  const uploadFiles = async (fileList) => {
    const files = [...(fileList ?? [])].filter((f) => f && f.size > 0)
    if (!files.length || !code) return
    setUploading(true)
    setUploadMsg('')
    let added = 0
    for (const file of files) {
      if (file.size > 15 * 1024 * 1024) {
        setUploadMsg(`Skipped ${file.name} (over 15 MB).`)
        continue
      }
      try {
        const res = await fetch('/api/songs/upload', {
          method: 'POST',
          headers: {
            'x-host-code': code,
            'x-song-filename': encodeURIComponent(file.name),
            'x-song-start': String(uploadStart || 0),
            'content-type': file.type || 'audio/mpeg',
          },
          body: await file.arrayBuffer(),
        })
        if (res.ok) {
          const data = await res.json()
          if (data?.song) {
            setDiskSongs((prev) => [...prev, data.song])
            added++
            // Auto-fetch lyrics in background for uploaded songs
            fetchLyricsFor(data.song.title, data.song.artist).then((lyr) => {
              if (!lyr?.found) return
              updateSavedOrUpload({ ...data.song, beforeLine: lyr.beforeLine, blankLine: lyr.blankLine, lyrics: lyr.lyrics })
            })
          }
        }
      } catch { /* continue */ }
    }
    setUploading(false)
    if (added > 0) setUploadMsg(`Uploaded ${added} audio file${added > 1 ? 's' : ''}! Auto-fetching lyrics in the background.`)
  }

  const fetchYt = async () => {
    if (!yt.url.trim() || !code) return
    setYtBusy(true)
    setYtErr('')
    try {
      const res = await fetch(`/api/songs/youtube?url=${encodeURIComponent(yt.url.trim())}`, { headers: { 'x-host-code': code } })
      const data = await res.json()
      if (!res.ok) setYtErr(data?.error || 'Invalid YouTube link.')
      else setYt((prev) => ({ ...prev, youtubeId: data.youtubeId, title: data.title || prev.title, artist: data.artist || prev.artist }))
    } catch {
      setYtErr('Could not look up that YouTube link.')
    } finally {
      setYtBusy(false)
    }
  }

  const addYt = async () => {
    if (!yt.youtubeId || !yt.title.trim()) return
    let beforeLine = yt.beforeLine.trim()
    let blankLine = yt.blankLine.trim()
    let lyrics = []
    if (!beforeLine || !blankLine) {
      setYtBusy(true)
      const lyr = await fetchLyricsFor(yt.title, yt.artist)
      setYtBusy(false)
      if (lyr?.found) {
        beforeLine = beforeLine || lyr.beforeLine
        blankLine = blankLine || lyr.blankLine
        lyrics = lyr.lyrics
      }
    }
    saveSongPersistent({
      id: `yt-${yt.youtubeId}`,
      kind: 'youtube',
      source: 'youtube',
      youtubeId: yt.youtubeId,
      title: yt.title.trim(),
      artist: yt.artist.trim() || 'Unknown Artist',
      year: '',
      category: yt.category.trim() || 'YouTube Pick',
      hint: yt.hint.trim(),
      startSec: Math.max(0, Number(yt.startSec) || 0),
      beforeLine,
      blankLine,
      lyrics,
      audioUrl: '',
    })
    setYt(blankYt)
    setYtErr('')
  }

  const addCustom = () => {
    if (!draft.title.trim()) return
    const lyrics = draft.lyricsText.split('\n').map((l) => l.trim()).filter(Boolean)
    saveSongPersistent({
      id: `custom-${Date.now()}`,
      kind: 'external',
      source: 'external',
      title: draft.title.trim(),
      artist: draft.artist.trim() || 'Unknown Artist',
      year: '',
      category: draft.category.trim() || 'Host Pick',
      hint: draft.hint.trim(),
      startSec: 0,
      beforeLine: draft.beforeLine.trim(),
      blankLine: draft.blankLine.trim(),
      lyrics,
      audioUrl: '',
    })
    setDraft(blankCustom)
  }

  const editPlayer = (i, p) => patch({ players: cfg.players.map((x, n) => (n === i ? { ...x, ...p } : x)) })
  const addPlayer = () => { if (cfg.players.length < 4) patch({ players: [...cfg.players, newPlayer(cfg.players.length)] }) }
  const removePlayer = (i) => { if (cfg.players.length > 2) patch({ players: cfg.players.filter((_, n) => n !== i) }) }

  // Dedupe added songs by id (disk + uploads + persistent saved)
  const mySongs = [...diskSongs, ...savedSongs.filter((s) => !diskSongs.some((d) => d.id === s.id))]
  const savedIds = new Set(mySongs.map((s) => s.id))

  const basePool = cfg.source === 'mine' ? mySongs
    : cfg.source === 'builtin' ? BUILT_IN_SONGS
      : [...mySongs, ...BUILT_IN_SONGS]
  const eligibleCount = basePool.filter((s) => isEligibleForMode(s, cfg.mode)).length
  const canStart = eligibleCount > 0

  const start = (e) => {
    e.preventDefault()
    if (!canStart) return
    previewAudio.current?.pause()
    const deck = drawTuneDeck({
      pool: cfg.source === 'builtin' ? BUILT_IN_SONGS : (cfg.source === 'mine' ? [] : BUILT_IN_SONGS),
      mode: cfg.mode,
      count: cfg.rounds,
      usedIds: getUsed('tune'),
      customSongs: cfg.source === 'builtin' ? [] : mySongs,
    })
    const builtInIds = deck.map((s) => s.id).filter((id) => BUILT_IN_SONGS.some((b) => b.id === id))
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
      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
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

        {/* Right Column */}
        <div className="space-y-6">
          {/* Mini-Game Picker */}
          <section className={panel}>
            <h2 className="font-sign text-3xl">Pick your mini-game</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {TUNE_MODES.map((m) => (
                <button key={m.id} type="button" aria-pressed={cfg.mode === m.id} onClick={() => patch({ mode: m.id })}
                  className={`border-4 border-bark p-2.5 text-left transition-colors ${cfg.mode === m.id ? 'bg-mustard shadow-[4px_4px_0_#2e1d14]' : 'bg-chalk hover:bg-mustard/35'}`}>
                  <div className="text-base font-extrabold">{m.name}</div>
                  <div className="mt-0.5 text-xs leading-snug text-bark/85">{m.desc}</div>
                </button>
              ))}
            </div>
          </section>

          {/* Add Songs Studio */}
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-sign text-3xl">Add Songs</h2>
              <span className="text-xs font-bold text-bark/75">
                {savedCloud ? 'Saved playlist synced to Firebase (famfued)' : 'No API keys needed for iTunes Search or YouTube!'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-b-2 border-bark/20 pb-3" role="tablist">
              {[
                ['search', 'Search Songs (Free)'],
                ['upload', 'Upload Audio'],
                ['youtube', 'YouTube Link'],
                ['custom', 'Custom / Lyrics'],
              ].map(([id, label]) => (
                <Btn key={id} look={tab === id ? 'yes' : 'plain'} aria-pressed={tab === id} onClick={() => setTab(id)}>
                  {label}
                </Btn>
              ))}
            </div>

            {/* Tab 1: iTunes Search */}
            {tab === 'search' && (
              <div className="mt-3 space-y-3">
                <div className="flex gap-2">
                  <input className={`${small} flex-1`} placeholder="Search artist or song (e.g. Eraserheads, SB19, Taylor Swift)…"
                    value={query} onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); doSearch() } }} />
                  <Btn look="main" disabled={searching || !query.trim()} onClick={doSearch}>{searching ? 'Searching…' : 'Search'}</Btn>
                </div>
                <p className="text-xs text-bark/75">Uses Apple’s free iTunes Search API (no key needed). Real 30s clips work with <b>Classic, Bid-a-Note, and Reverse Clip!</b></p>
                {searchErr && <p className="text-sm font-bold text-tomato">{searchErr}</p>}
                {results.length > 0 && (
                  <ul className="max-h-64 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk">
                    {results.map((r) => {
                      const already = savedIds.has(r.id)
                      return (
                        <li key={r.id} className="flex items-center gap-2 px-3 py-2">
                          <button type="button" onClick={() => togglePreview(r)}
                            className="shrink-0 border-2 border-bark bg-white px-2.5 py-1 text-sm font-extrabold">
                            {previewId === r.id ? '■' : '▶'}
                          </button>
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="truncate font-extrabold">{r.title}</div>
                            <div className="truncate text-xs text-bark/75">{r.artist} · {r.category}{r.year ? ` (${r.year})` : ''}</div>
                          </div>
                          <Btn look={already ? 'plain' : 'yes'} disabled={already || addingId === r.id} onClick={() => addItunesSong(r)}>
                            {already ? 'Added' : addingId === r.id ? 'Adding…' : '+ Add'}
                          </Btn>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}

            {/* Tab 2: Drag & Drop Upload */}
            {tab === 'upload' && (
              <div className="mt-3 space-y-3">
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); uploadFiles(e.dataTransfer.files) }}
                  onClick={() => fileInput.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center border-4 border-dashed border-bark px-4 py-7 text-center transition-colors ${dragOver ? 'bg-mustard/50' : 'bg-chalk hover:bg-mustard/25'}`}
                >
                  <input ref={fileInput} type="file" accept="audio/*" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
                  <p className="text-lg font-extrabold">{uploading ? 'Uploading…' : 'Drop MP3 / M4A / WAV files here, or click to browse'}</p>
                  <p className="mt-1 text-xs text-bark/75">Name files like <b>Artist - Song Title.mp3</b> for auto-labeling. Max 15 MB per file. Works with Reverse Clip!</p>
                </div>
                <div className="flex items-center gap-3 text-sm font-bold">
                  <label>Default start second (skip intro):
                    <NumberField className="ml-2 w-20" min={0} max={300} value={uploadStart} onCommit={setUploadStart} />
                  </label>
                </div>
                {uploadMsg && <p className="text-sm font-bold text-bottle">{uploadMsg}</p>}
              </div>
            )}

            {/* Tab 3: YouTube Link */}
            {tab === 'youtube' && (
              <div className="mt-3 space-y-3">
                <div className="flex gap-2">
                  <input className={`${small} flex-1`} placeholder="Paste YouTube link (youtube.com/watch?v=… or youtu.be/…)"
                    value={yt.url} onChange={(e) => setYt({ ...yt, url: e.target.value })} />
                  <Btn look="main" disabled={ytBusy || !yt.url.trim()} onClick={fetchYt}>{ytBusy ? 'Loading…' : 'Fetch info'}</Btn>
                </div>
                {ytErr && <p className="text-sm font-bold text-tomato">{ytErr}</p>}
                {yt.youtubeId && (
                  <div className="grid gap-2 border-2 border-bark bg-chalk p-3 sm:grid-cols-2">
                    <input className={small} placeholder="Song title *" value={yt.title} onChange={(e) => setYt({ ...yt, title: e.target.value })} />
                    <input className={small} placeholder="Artist" value={yt.artist} onChange={(e) => setYt({ ...yt, artist: e.target.value })} />
                    <input className={small} placeholder="Category / era" value={yt.category} onChange={(e) => setYt({ ...yt, category: e.target.value })} />
                    <label className="flex items-center gap-2 text-sm font-bold">Start sec:
                      <NumberField className="w-20" min={0} max={3600} value={yt.startSec} onCommit={(startSec) => setYt({ ...yt, startSec })} />
                    </label>
                    <input className={small} placeholder="Before line (optional)" value={yt.beforeLine} onChange={(e) => setYt({ ...yt, beforeLine: e.target.value })} />
                    <input className={small} placeholder="Missing words (optional)" value={yt.blankLine} onChange={(e) => setYt({ ...yt, blankLine: e.target.value })} />
                    <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                      <Btn look="yes" disabled={!yt.title.trim()} onClick={addYt}>+ Save YouTube Song</Btn>
                      <span className="text-xs text-bark/75">Works with Classic Buzz-In &amp; Bid-a-Note (use Search or Upload for Reverse Clip).</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Custom / Lyrics / External */}
            {tab === 'custom' && (
              <div className="mt-3 space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className={small} placeholder="Song title *" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                  <input className={small} placeholder="Artist / singer" value={draft.artist} onChange={(e) => setDraft({ ...draft, artist: e.target.value })} />
                  <input className={small} placeholder="Category / era (Hint 1)" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
                  <input className={small} placeholder="Clue / hint (Hint 3)" value={draft.hint} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} />
                  <input className={small} placeholder="Before line (Continue Lyrics)" value={draft.beforeLine} onChange={(e) => setDraft({ ...draft, beforeLine: e.target.value })} />
                  <input className={small} placeholder="Missing words (Continue Lyrics)" value={draft.blankLine} onChange={(e) => setDraft({ ...draft, blankLine: e.target.value })} />
                  <textarea className={`${small} sm:col-span-2`} rows={3} placeholder="Guess-by-Lyrics lines (one per line)" value={draft.lyricsText} onChange={(e) => setDraft({ ...draft, lyricsText: e.target.value })} />
                </div>
                <Btn look="yes" disabled={!draft.title.trim()} onClick={addCustom}>+ Save Custom Song</Btn>
              </div>
            )}

            {/* Your Added Songs List */}
            {mySongs.length > 0 && (
              <div className="mt-4 border-t-2 border-bark/20 pt-3">
                <h3 className="mb-2 text-sm font-extrabold uppercase">Your Added Songs ({mySongs.length})</h3>
                <ul className="max-h-96 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk">
                  {mySongs.map((s) => {
                    const [badgeLabel, badgeCls] = SOURCE_BADGE[s.source] ?? SOURCE_BADGE[s.kind] ?? ['Song', 'bg-bark text-chalk']
                    const hasLyrics = Boolean(s.beforeLine && s.blankLine) || (Array.isArray(s.lyrics) && s.lyrics.length >= 2)
                    return (
                      <li key={s.id} className="px-3 py-1.5 text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`shrink-0 border border-bark px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${badgeCls}`}>{badgeLabel}</span>
                          <span className="min-w-0 flex-1 truncate"><b>{s.title}</b> — {s.artist}</span>
                          <span className={`shrink-0 border border-bark px-1.5 py-0.5 text-[10px] font-extrabold ${hasLyrics ? 'bg-bottle text-chalk' : 'bg-white text-bark/65'}`}>
                            {hasLyrics ? '✓ Lyrics' : 'No lyrics'}
                          </span>
                          {s.kind === 'file' && (
                            <button type="button" onClick={() => togglePreview(s)} className="border border-bark bg-white px-2 py-0.5 text-xs font-bold">
                              {previewId === s.id ? '■' : '▶'}
                            </button>
                          )}
                          {s.source !== 'folder' && (
                            <button type="button" onClick={() => setEditingSongId(editingSongId === s.id ? null : s.id)}
                              className="border border-bark bg-white px-2 py-0.5 text-xs font-bold">
                              Lyrics
                            </button>
                          )}
                          {s.source !== 'folder' && (
                            <button type="button" className="text-xs font-bold underline" onClick={() => removeSong(s)}>Remove</button>
                          )}
                        </div>
                        {editingSongId === s.id && (
                          <LyricsEditor
                            song={s}
                            onFetch={fetchLyricsFor}
                            onSave={updateSavedOrUpload}
                            onClose={() => setEditingSongId(null)}
                          />
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </section>

          {/* Source & Scoring */}
          <section className={panel}>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Song source">
              <span className="mr-1 font-bold">Play from</span>
              {[
                ['all', `All (${mySongs.length + BUILT_IN_SONGS.length})`],
                ['mine', `My Added Songs (${mySongs.length})`],
                ['builtin', `Built-in (${BUILT_IN_SONGS.length})`],
              ].map(([id, label]) => (
                <Btn key={id} look={cfg.source === id ? 'yes' : 'plain'} onClick={() => patch({ source: id })}>{label}</Btn>
              ))}
            </div>
            <p className="mt-2 text-sm font-bold text-bark/80">
              {eligibleCount} eligible song{eligibleCount === 1 ? '' : 's'} for <b>{TUNE_MODES.find((m) => m.id === cfg.mode)?.name}</b>.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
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
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <Btn look="main" big type="submit" disabled={!canStart}>Start Videoke Showdown</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </form>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Person } from '../art/Person.jsx'
import { FAMILY_COLORS } from '../components/palette.js'
import { inSongGroups, SONG_GROUPS, songFacts } from '../data/songGroups.js'
import { SONG_IDEAS } from '../data/songIdeas.js'
import { BUILT_IN_SONGS, drawTuneDeck, freshSongs, plain, songKey, TUNE_HISTORY, TUNE_MODES } from '../data/tuneSongs.js'
import { lyricCut, pickMissingLine } from '../game/lyricSync.js'
import { getUsed, resetGameHistory, subscribeHistory } from './history.js'
import { deleteSavedSong, extractYoutubeLinks, forgetMissing, loadSavedSongs, readLocalSaved, readMissing, restoreMissing, saveSong } from './savedSongs.js'
import { SongGroupPicker } from './SongGroupPicker.jsx'
import { SongIdeas } from './SongIdeas.jsx'
import { hasLyrics, needsSync, syncSongs } from './syncSongs.js'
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
  allowRepeats: false,
})

const SOURCE_BADGE = {
  r2: ['Cloud MP3', 'bg-bottle text-chalk'],
  itunes: ['iTunes 30s', 'bg-blue text-chalk'],
  upload: ['Upload', 'bg-mustard text-[#17100b]'],
  folder: ['public/songs', 'bg-mustard text-[#17100b]'],
  youtube: ['YouTube', 'bg-tomato text-chalk'],
  external: ['Custom', 'bg-bottle text-chalk'],
}

const fmtSec = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return '0:00'
  const m = Math.floor(n / 60)
  const r = Math.round((n - m * 60) * 10) / 10
  const whole = Math.floor(r)
  const dec = Math.round((r - whole) * 10)
  return `${m}:${String(whole).padStart(2, '0')}${dec ? `.${dec}` : ''}`
}

const fmtSecFixed = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return '0:00.0'
  const m = Math.floor(n / 60)
  const r = Math.floor((n - m * 60) * 10) / 10
  const whole = Math.floor(r)
  const dec = Math.round((r - whole) * 10)
  return `${m}:${String(whole).padStart(2, '0')}.${dec}`
}

const parseCut = (val) => {
  if (val === '' || val === null || val === undefined) return null
  const n = Number(val)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(3600, Math.round(n * 10) / 10)
}

const parsePastedLines = (text) => {
  const out = []
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const m = raw.match(/\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/)
    const timeSec = m
      ? Math.round((Number(m[1]) * 60 + Number(m[2]) + Number((m[3] || '0').padEnd(3, '0')) / 1000) * 10) / 10
      : null
    const noTime = raw.replace(/\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g, '').trim()
    if (!noTime || /^[([][^\])]+[)\]]$/.test(noTime)) continue
    const line = noTime.replace(/\s+/g, ' ').trim()
    if (line.length < 4) continue
    if (out.length && out[out.length - 1].text === line) continue
    out.push({ text: line, timeSec })
  }
  return out
}

const baseName = (filename) => String(filename ?? '').replace(/\.[^.]+$/, '').trim().toLowerCase()
const normText = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
const wordCount = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length

const pickFromTimedLines = (timedLines, title = '') => {
  const timed = (Array.isArray(timedLines) ? timedLines : []).filter((x) => x?.text)
  const clean = timed.map((x) => x.text)
  if (clean.length < 2) {
    return { beforeLine: '', blankLine: '', lyrics: clean.slice(0, 4), continueStartSec: null, continueStopSec: null }
  }
  const normTitle = normText(title)
  const spoilerFree = (line) => !normTitle || normTitle.length < 4 || !normText(line).includes(normTitle)
  const seen = new Set()
  const picked = []
  const tryAdd = (line) => {
    const key = normText(line)
    if (!key || seen.has(key) || picked.length >= 4) return
    seen.add(key)
    picked.push(line)
  }
  for (const line of clean) {
    const wc = wordCount(line)
    if (spoilerFree(line) && wc >= 3 && wc <= 14) tryAdd(line)
  }
  if (picked.length < 4) for (const line of clean) if (spoilerFree(line)) tryAdd(line)
  if (picked.length < 4) for (const line of clean) tryAdd(line)

  const missing = pickMissingLine(timed, title)
    ?? { beforeLine: clean[0], blankLine: clean[1], continueStartSec: null, continueStopSec: null }
  return { ...missing, lyrics: picked }
}

function LyricsEditor({ song, onFetch, onSave, onClose }) {
  const [title, setTitle] = useState(song.title)
  const [artist, setArtist] = useState(song.artist)
  const [startSec, setStartSec] = useState(song.startSec ?? 0)
  const [timedLines, setTimedLines] = useState([])
  const [beforeLine, setBeforeLine] = useState(song.beforeLine || '')
  const [blankLine, setBlankLine] = useState(song.blankLine || '')
  const [guessLines, setGuessLines] = useState(Array.isArray(song.lyrics) ? song.lyrics : [])
  const [cutStart, setCutStart] = useState(lyricCut(song) ? String(song.continueStartSec ?? 0) : '')
  const [cutStop, setCutStop] = useState(lyricCut(song) ? String(song.continueStopSec) : '')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  // Live audio scrubber state (for iTunes previews & uploaded audio)
  const audioRef = useRef(null)
  const stopAtRef = useRef(null)
  const [curTime, setCurTime] = useState(0)
  const [durTime, setDurTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const canScrub = song.kind === 'file' && Boolean(song.previewUrl || song.audioUrl)
  const isItunes = song.source === 'itunes'

  useEffect(() => {
    const el = audioRef.current
    if (!el) return undefined
    let rafId = 0
    const tick = () => {
      setCurTime(el.currentTime)
      if (stopAtRef.current != null && el.currentTime >= stopAtRef.current) {
        el.pause()
        stopAtRef.current = null
        setIsPlaying(false)
        return
      }
      if (!el.paused) rafId = requestAnimationFrame(tick)
    }
    const onPlay = () => {
      setIsPlaying(true)
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(tick)
    }
    const onPause = () => {
      setIsPlaying(false)
      cancelAnimationFrame(rafId)
      setCurTime(el.currentTime)
    }
    const onMeta = () => setDurTime(Number.isFinite(el.duration) ? el.duration : 0)
    const onTime = () => setCurTime(el.currentTime)
    const onEnded = () => {
      stopAtRef.current = null
      setIsPlaying(false)
      cancelAnimationFrame(rafId)
      setCurTime(el.currentTime)
    }
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('seeked', onTime)
    el.addEventListener('ended', onEnded)
    return () => {
      cancelAnimationFrame(rafId)
      el.pause()
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('seeked', onTime)
      el.removeEventListener('ended', onEnded)
    }
  }, [canScrub])

  const togglePlay = () => {
    const el = audioRef.current
    if (!el) return
    stopAtRef.current = null
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  const testCut = () => {
    const el = audioRef.current
    const s = parseCut(cutStart) ?? 0
    const e = parseCut(cutStop)
    if (!el || e == null || e <= s) return
    stopAtRef.current = e
    el.currentTime = s
    el.play().catch(() => { stopAtRef.current = null })
  }

  const setStartHere = () => {
    const el = audioRef.current
    if (!el) return
    const val = Math.round(el.currentTime * 10) / 10
    setCutStart(String(val))
    setMsg(`Start set to ${fmtSecFixed(val)}.`)
  }

  const setStopHere = () => {
    const el = audioRef.current
    if (!el) return
    const val = Math.round(el.currentTime * 10) / 10
    setCutStop(String(val))
    setMsg(`Stop before blank set to ${fmtSecFixed(val)}.`)
  }

  const runFetch = async () => {
    setBusy(true)
    setMsg('')
    const data = await onFetch(title, artist)
    setBusy(false)
    if (!data?.found) {
      setMsg('No lyrics found automatically. Paste the lyrics below to use the 1-click picker!')
      setPasteOpen(true)
      return
    }
    const incoming = Array.isArray(data.timedLines)
      ? data.timedLines
      : (data.lines ?? []).map((text) => ({ text, timeSec: null }))
    setTimedLines(incoming)
    if (!beforeLine) setBeforeLine(data.beforeLine || '')
    if (!blankLine) setBlankLine(data.blankLine || '')
    if (!guessLines.length) setGuessLines(data.lyrics ?? [])
    let note = ''
    if (cutStart === '' && cutStop === '' && data.continueStopSec != null) {
      if (!isItunes) {
        setCutStart(String(data.continueStartSec ?? 0))
        setCutStop(String(data.continueStopSec))
        note = ` Auto-cut: ${fmtSec(data.continueStartSec ?? 0)} → ${fmtSec(data.continueStopSec)}.`
      } else {
        note = ' Apple’s clip starts mid-song: play it below and press Stop where the missing line begins.'
      }
    }
    setMsg(`Found ${incoming.length} ${data.synced ? 'timestamped ' : ''}lines via ${data.source}.${note}`)
  }

  const pickContinuePair = (idx) => {
    const item = timedLines[idx]
    const next = timedLines[idx + 1]
    if (!item || !next) return
    setBeforeLine(item.text)
    setBlankLine(next.text)
    if (item.timeSec != null && next.timeSec != null && next.timeSec > item.timeSec) {
      const prevTime = timedLines[idx - 1]?.timeSec
      const leadSec = prevTime != null && prevTime < item.timeSec && (item.timeSec - prevTime) <= 8
        ? prevTime
        : Math.max(0, item.timeSec - 2.5)
      const s = Math.round(leadSec * 10) / 10
      const e = Math.max(s + 1, Math.round((next.timeSec - 0.15) * 10) / 10)
      if (!isItunes) {
        setCutStart(String(s))
        setCutStop(String(e))
        setMsg(`Aligned to ${fmtSec(s)} → ${fmtSec(e)} (stops right before the blank line).`)
      } else {
        setMsg('Line chosen. Now play the clip below and press Stop where the missing line begins.')
      }
    }
  }

  const toggleGuess = (line) => {
    setGuessLines((prev) => (prev.includes(line)
      ? prev.filter((x) => x !== line)
      : prev.length < 6 ? [...prev, line] : prev))
  }

  const save = () => {
    audioRef.current?.pause()
    onSave({
      ...song,
      title: title.trim() || song.title,
      artist: artist.trim() || song.artist,
      startSec,
      beforeLine: beforeLine.trim(),
      blankLine: blankLine.trim(),
      lyrics: guessLines.map((l) => l.trim()).filter(Boolean),
      continueStartSec: parseCut(cutStart),
      continueStopSec: parseCut(cutStop),
      cutChecked: parseCut(cutStop) != null,
    })
    onClose()
  }

  const parsedStart = parseCut(cutStart)
  const parsedStop = parseCut(cutStop)
  const canTestCut = canScrub && parsedStop != null && parsedStop > (parsedStart ?? 0)

  return (
    <div className="mt-2 space-y-3 border-4 border-bark bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-extrabold">
          Edit song: <span className="text-[#145c63]">{song.title}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Btn look="main" disabled={busy} onClick={runFetch}>{busy ? 'Fetching…' : 'Auto-fetch lyrics'}</Btn>
          <Btn onClick={() => setPasteOpen((x) => !x)}>Paste lyrics</Btn>
          <button type="button" className="px-2 text-xs font-bold underline" onClick={() => { audioRef.current?.pause(); onClose() }}>Close</button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-xs font-bold">Song title (the answer)
          <input className={`${small} mt-0.5 w-full text-sm`} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="text-xs font-bold">Artist
          <input className={`${small} mt-0.5 w-full text-sm`} maxLength={100} value={artist} onChange={(e) => setArtist(e.target.value)} />
        </label>
        <label className="text-xs font-bold">Clip starts at (s)
          <NumberField className="mt-0.5 block w-24 text-sm" min={0} max={song.uploaded ? 600 : 3600} value={startSec} onCommit={setStartSec} />
        </label>
      </div>
      {song.kind === 'youtube' && (
        <p className="text-xs">
          Long intro? <a className="font-bold underline" target="_blank" rel="noreferrer" href={`https://www.youtube.com/watch?v=${song.youtubeId}&t=${startSec}s`}>Listen on YouTube</a>, then type the second where the clip should start.
        </p>
      )}

      {msg && <p className="text-xs font-bold text-bottle">{msg}</p>}

      {canScrub && (
        <div className="space-y-2 border-2 border-bark bg-chalk p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <span>Align audio cut (Live Scrubber)</span>
            <span className="tabular-nums text-[#145c63]">{fmtSecFixed(curTime)} / {fmtSecFixed(durTime)}</span>
          </div>
          <audio ref={audioRef} src={song.previewUrl || song.audioUrl} controls preload="metadata" className="h-8 w-full" />
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={togglePlay}>{isPlaying ? '■ Stop' : '▶ Play'}</Btn>
            <Btn onClick={setStartHere}>Set Start Here</Btn>
            <Btn look="main" onClick={setStopHere}>Set Stop Here (Before Blank)</Btn>
            <Btn look="yes" disabled={!canTestCut} onClick={testCut}>
              Test Cut ▶{canTestCut ? ` (${fmtSec(parsedStart ?? 0)} → ${fmtSec(parsedStop)})` : ''}
            </Btn>
          </div>
          {isItunes && parsedStop == null && (
            <p className="text-[11px] font-bold text-bark/75">
              Tip: iTunes clips are 30s previews that often start mid-song — press Play and tap Start/Stop right around the blank line.
            </p>
          )}
        </div>
      )}

      {pasteOpen && (
        <div className="space-y-2 border-2 border-bark bg-chalk p-2">
          <textarea className={`${small} w-full text-sm`} rows={4} placeholder="Paste full song lyrics or [mm:ss.xx] LRC lyrics here…"
            value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
          <Btn look="yes" onClick={() => {
            const parsed = parsePastedLines(pasteText)
            setTimedLines(parsed)
            setPasteOpen(false)
            setMsg(`Loaded ${parsed.length} clickable lines!`)
          }}>Load lines</Btn>
        </div>
      )}

      {timedLines.length > 0 && (
        <ul className="max-h-56 divide-y divide-bark/15 overflow-auto border-2 border-bark bg-chalk text-xs">
          {timedLines.map((item, i) => {
            const line = item.text
            const isBefore = beforeLine === line
            const isBlank = blankLine === line
            const isGuess = guessLines.includes(line)
            return (
              <li key={`${i}-${line.slice(0, 12)}`}
                className={`flex items-center gap-1.5 px-2 py-1 ${isBlank ? 'bg-mustard/60' : isBefore ? 'bg-bottle/20' : ''}`}>
                {item.timeSec != null && (
                  <span className="shrink-0 border border-bark/40 bg-white px-1 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#145c63]">
                    {fmtSec(item.timeSec)}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate font-bold" title={line}>{line}</span>
                <button type="button" disabled={i >= timedLines.length - 1}
                  onClick={() => pickContinuePair(i)}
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
        <label className="text-xs font-bold">Start (s)
          <input type="number" step="0.5" min={0} max={3600} placeholder="Auto / 0"
            className={`${small} mt-0.5 w-full text-sm tabular-nums`} value={cutStart} onChange={(e) => setCutStart(e.target.value)} />
        </label>
        <label className="text-xs font-bold">Stop before blank (s)
          <input type="number" step="0.5" min={0} max={3600} placeholder="Not set"
            className={`${small} mt-0.5 w-full text-sm tabular-nums`} value={cutStop} onChange={(e) => setCutStop(e.target.value)} />
        </label>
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

      <div className="flex flex-wrap gap-2">
        <Btn look="yes" onClick={save}>Save song</Btn>
        {(cutStart !== '' || cutStop !== '') && (
          <Btn onClick={() => { setCutStart(''); setCutStop('') }}>Clear cut</Btn>
        )}
        <Btn onClick={() => { audioRef.current?.pause(); onClose() }}>Cancel</Btn>
      </div>
    </div>
  )
}

export function TuneSetup({ dispatch, initialConfig, code, back }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.players) ? initialConfig : defaults()))
  const [tab, setTab] = useState('ideas')
  const [diskSongs, setDiskSongs] = useState([]) // folder + session uploads
  const [savedSongs, setSavedSongs] = useState(readLocalSaved) // kept in this browser, and in Firebase when it is set up
  const [savedCloud, setSavedCloud] = useState(false)
  const [missing, setMissing] = useState(readMissing)
  const [restoring, setRestoring] = useState(false)
  const [cloudAudio, setCloudAudio] = useState({ enabled: false, bucket: null })

  // Search tab state
  const [listFind, setListFind] = useState('') // search in Your Added Songs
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
  const [ytText, setYtText] = useState('')
  const [ytLog, setYtLog] = useState([]) // { key, label, state: 'busy' | 'done' | 'skip' | 'fail', note }
  const [ytBusy, setYtBusy] = useState(false)
  const [ytErr, setYtErr] = useState('')

  // Custom tab state
  const [draft, setDraft] = useState(blankCustom)
  const [saveErr, setSaveErr] = useState('')
  const [adding, setAdding] = useState(null) // { busy, done, failed, of } for songs added from the group picker
  const [sync, setSync] = useState(null) // { at, of } while working, then { done, failed, stopped }

  // Played songs, re-read whenever the history changes
  const [, setTick] = useState(0)
  useEffect(() => subscribeHistory(() => setTick((n) => n + 1)), [])

  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  useEffect(() => () => { previewAudio.current?.pause() }, [])

  useEffect(() => {
    if (!code) return
    const headers = { 'x-host-code': code }
    fetch('/api/songs', { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setDiskSongs(Array.isArray(d?.songs) ? d.songs : [])
        if (d) setCloudAudio({ enabled: Boolean(d.cloudAudio), bucket: d.r2Bucket || null })
      })
      .catch(() => {})
    loadSavedSongs(code).then(({ songs, cloud }) => {
      setSavedSongs(songs)
      setSavedCloud(cloud)
      setMissing(readMissing())
    })
  }, [code])

  const saveSongPersistent = async (song) => {
    const saving = saveSong(code, song)
    setSavedSongs(readLocalSaved())
    const { full } = await saving
    setSavedSongs(readLocalSaved())
    setSaveErr(full ? 'Your song list is full (300). Remove some songs first.' : '')
    return !full
  }

  const putBack = async () => {
    setRestoring(true)
    setSavedSongs(await restoreMissing(code))
    setMissing(readMissing())
    setSaveErr(readMissing().length ? 'Your song list is full (300). Remove some songs first.' : '')
    setRestoring(false)
  }

  const removeSong = (song) => {
    if (song.uploaded) {
      setDiskSongs((prev) => prev.filter((x) => x.id !== song.id))
      if (code) fetch(`/api/songs/upload/${encodeURIComponent(song.id)}`, { method: 'DELETE', headers: { 'x-host-code': code } }).catch(() => {})
      return
    }
    deleteSavedSong(code, song.id)
    setSavedSongs(readLocalSaved())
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
          body: JSON.stringify({
            beforeLine: updated.beforeLine,
            blankLine: updated.blankLine,
            lyrics: updated.lyrics,
            continueStartSec: updated.continueStartSec ?? null,
            continueStopSec: updated.continueStopSec ?? null,
            title: updated.title,
            artist: updated.artist,
            year: updated.year,
            origin: updated.origin,
            startSec: updated.startSec,
          }),
        }).catch(() => {})
      }
      return true
    }
    return saveSongPersistent(updated)
  }

  const withAppleLyrics = async (r) => {
    const lyr = await fetchLyricsFor(r.title, r.artist)
    return lyr?.found
      ? {
        ...r,
        beforeLine: lyr.beforeLine,
        blankLine: lyr.blankLine,
        lyrics: lyr.lyrics,
        // Lyric times count from the start of the song, not of Apple's clip.
        continueStartSec: null,
        continueStopSec: null,
      }
      : r
  }

  const addItunesSong = async (r) => {
    setAddingId(r.id)
    await saveSongPersistent(await withAppleLyrics(r))
    setAddingId(null)
  }

  const askSongs = async (path) => {
    const res = await fetch(path, { headers: { 'x-host-code': code } }).catch(() => null)
    return res?.ok ? (await res.json()).songs ?? [] : null
  }

  // Songs ticked in the Song Ideas list. Apple may retire a track number, so a
  // missing one is searched for by name.
  const addIdeas = async (ideas, report) => {
    ideas.forEach((s) => report(s.trackId, { state: 'busy', note: 'Finding the song' }))
    const found = new Map()
    for (let i = 0; i < ideas.length; i += 100) {
      const songs = await askSongs(`/api/songs/lookup?ids=${ideas.slice(i, i + 100).map((s) => s.trackId).join(',')}`)
      songs?.forEach((s) => found.set(s.trackId, s))
    }
    const waiting = [...ideas]
    const worker = async () => {
      while (waiting.length) {
        const idea = waiting.shift()
        const track = found.get(idea.trackId)
          ?? (await askSongs(`/api/songs/search?q=${encodeURIComponent(`${idea.title} ${idea.artist}`)}`))?.find((s) => songKey(s) === songKey(idea))
        if (!track) {
          report(idea.trackId, { state: 'fail', note: 'Apple did not answer or no longer has it. Try again, or use a YouTube link.' })
          continue
        }
        const song = await withAppleLyrics({
          ...track,
          title: idea.title,
          artist: idea.artist,
          year: String(idea.year ?? track.year ?? ''),
          category: idea.group,
          hint: `The artist starts with "${[...idea.artist][0].toUpperCase()}"`,
        })
        const ok = await saveSongPersistent(song)
        report(idea.trackId, ok
          ? { state: 'done', note: song.lyrics?.length ? 'Added, with lyrics' : 'Added, no lyrics found' }
          : { state: 'fail', note: 'Your song list is full' })
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
  }

  const uploadFiles = async (fileList) => {
    const all = [...(fileList ?? [])].filter((f) => f && f.size > 0)
    if (!all.length || !code) return
    const lyricMap = new Map()
    const audioFiles = []
    for (const file of all) {
      if (/\.(lrc|txt)$/i.test(file.name)) lyricMap.set(baseName(file.name), file)
      else audioFiles.push(file)
    }
    if (!audioFiles.length) {
      setUploadMsg('Drop an audio file (.mp3 / .m4a / .wav) along with your .lrc / .txt lyrics file (same filename).')
      return
    }
    setUploading(true)
    setUploadMsg('')
    let added = 0
    let paired = 0
    let savedToR2 = 0
    for (const file of audioFiles) {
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
        if (!res.ok) {
          const err = await res.json().catch(() => null)
          setUploadMsg(err?.error || `Failed to upload ${file.name}.`)
          continue
        }
        const data = await res.json()
        if (!data?.song) continue
        const isPersistent = Boolean(data.persistent)
        added++
        if (isPersistent) savedToR2++

        const lyricFile = lyricMap.get(baseName(file.name))
        if (lyricFile) {
          const rawLyrics = await lyricFile.text().catch(() => '')
          const timed = parsePastedLines(rawLyrics)
          const picked = pickFromTimedLines(timed, data.song.title)
          const merged = { ...data.song, ...picked }
          paired++
          if (isPersistent) {
            await saveSongPersistent(merged)
          } else {
            setDiskSongs((prev) => [...prev, merged])
            updateSavedOrUpload(merged)
          }
        } else if (isPersistent) {
          await saveSongPersistent(data.song)
          fetchLyricsFor(data.song.title, data.song.artist).then((lyr) => {
            if (!lyr?.found) return
            saveSongPersistent({
              ...data.song,
              beforeLine: lyr.beforeLine,
              blankLine: lyr.blankLine,
              lyrics: lyr.lyrics,
              continueStartSec: lyr.continueStartSec ?? null,
              continueStopSec: lyr.continueStopSec ?? null,
            })
          })
        } else {
          setDiskSongs((prev) => [...prev, data.song])
          fetchLyricsFor(data.song.title, data.song.artist).then((lyr) => {
            if (!lyr?.found) return
            updateSavedOrUpload({
              ...data.song,
              beforeLine: lyr.beforeLine,
              blankLine: lyr.blankLine,
              lyrics: lyr.lyrics,
              continueStartSec: lyr.continueStartSec ?? null,
              continueStopSec: lyr.continueStopSec ?? null,
            })
          })
        }
      } catch { /* continue */ }
    }
    setUploading(false)
    if (added > 0) {
      const dest = savedToR2 > 0 ? ' to Cloudflare R2 (permanent)' : ' (this session)'
      const lyrNote = paired > 0 ? ` · ${paired} paired with .lrc/.txt lyrics!` : ' · auto-fetching lyrics in the background.'
      setUploadMsg(`Uploaded ${added} audio file${added > 1 ? 's' : ''}${dest}${lyrNote}`)
    }
  }

  // One paste adds everything: each link is looked up, named, and given lyrics.
  const addYoutube = async (text) => {
    const links = extractYoutubeLinks(text)
    if (!code || ytBusy) return
    setYtLog([])
    setYtErr(links.length ? '' : 'No YouTube link found. Copy the link from the address bar or the Share button.')
    if (!links.length) return
    setYtBusy(true)
    const log = (key, row) => setYtLog((prev) => (prev.some((x) => x.key === key) ? prev.map((x) => (x.key === key ? { ...x, ...row } : x)) : [...prev, { key, ...row }]))
    const lookup = async (url) => {
      try {
        const res = await fetch(`/api/songs/youtube?url=${encodeURIComponent(url)}`, { headers: { 'x-host-code': code } })
        const data = await res.json()
        return res.ok ? data : { error: 'bad-link' }
      } catch {
        return { error: 'busy' }
      }
    }
    const WHY = {
      unavailable: 'Private, deleted, or blocked from playing outside YouTube. Try another upload of the song.',
      busy: 'YouTube did not answer. Try again in a moment.',
      'bad-link': 'Not a video or playlist link. Mixes and channels do not work.',
      'no-playlist': 'Playlist not found. It must be public or unlisted.',
    }

    const videos = new Map() // id -> known info, or null when it still needs a lookup
    for (const link of links) {
      const info = await lookup(link)
      if (info.videos?.length) info.videos.forEach((v) => { if (!videos.has(v.youtubeId)) videos.set(v.youtubeId, null) })
      else if (info.error) log(link, { label: info.title || link, state: 'fail', note: WHY[info.error] })
      else videos.set(info.youtubeId, info)
    }

    const have = new Set(readLocalSaved().map((s) => s.id))
    const known = new Set([...readLocalSaved(), ...diskSongs].map(songKey))
    const addOne = async ([id, info]) => {
      const songId = `yt-${id}`
      if (have.has(songId)) return log(id, { label: readLocalSaved().find((s) => s.id === songId)?.title ?? id, state: 'skip', note: 'Already in your songs' })
      log(id, { label: info?.title || 'Looking up the video', state: 'busy', note: '' })
      const v = info ?? await lookup(id)
      if (v.error || !v.title) return log(id, { label: v.title || `youtu.be/${id}`, state: 'fail', note: WHY[v.error] ?? WHY.busy })
      const label = `${v.title} — ${v.artist || 'Unknown Artist'}`
      if (known.has(songKey(v))) return log(id, { label, state: 'skip', note: 'You already have this song' })
      known.add(songKey(v))
      log(id, { label, note: 'Finding lyrics' })
      const lyr = await fetchLyricsFor(v.title, v.artist)
      const ok = await saveSongPersistent({
        id: songId,
        kind: 'youtube',
        source: 'youtube',
        youtubeId: id,
        title: v.title,
        artist: v.artist || 'Unknown Artist',
        year: '',
        category: 'YouTube Pick',
        hint: v.artist ? `The artist starts with "${[...v.artist][0].toUpperCase()}"` : '',
        startSec: v.startSec || 0,
        continueStartSec: lyr?.found ? lyr.continueStartSec ?? null : null,
        continueStopSec: lyr?.found ? lyr.continueStopSec ?? null : null,
        beforeLine: lyr?.found ? lyr.beforeLine : '',
        blankLine: lyr?.found ? lyr.blankLine : '',
        lyrics: lyr?.found ? lyr.lyrics : [],
        audioUrl: '',
      })
      log(id, ok
        ? { state: 'done', note: lyr?.found ? 'Added, with lyrics' : 'Added. No lyrics found, so not for the two lyrics games' }
        : { state: 'fail', note: 'Your song list is full' })
    }
    const waiting = [...videos]
    const worker = async () => { while (waiting.length) await addOne(waiting.shift()) }
    await Promise.all([worker(), worker(), worker()])
    setYtText('')
    setYtBusy(false)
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
  // Edits to a song in the songs folder are kept as a saved copy, which wins.
  const mySongs = [
    ...diskSongs.map((d) => (d.uploaded ? d : { ...d, ...savedSongs.find((s) => s.id === d.id && songKey(s) === songKey(d)) })),
    ...savedSongs.filter((s) => !diskSongs.some((d) => d.id === s.id)),
  ]
  const savedIds = new Set(mySongs.map((s) => s.id))
  const findWords = listFind.split(/\s+/).map(plain).filter(Boolean)
  const shownSongs = mySongs.filter((s) => findWords.every((w) => plain(`${s.title} ${s.artist}`).includes(w)))

  const groups = cfg.groups ?? []
  const sourcePool = cfg.source === 'mine' ? mySongs
    : cfg.source === 'builtin' ? BUILT_IN_SONGS
      : [...mySongs, ...BUILT_IN_SONGS]
  const basePool = sourcePool.filter((s) => inSongGroups(s, groups))
  const playable = freshSongs(sourcePool, cfg.mode, [])
  const groupCounts = Object.fromEntries(SONG_GROUPS.map((g) => [g.id, playable.filter((s) => inSongGroups(s, [g.id])).length]))
  const owned = new Set(mySongs.map(songKey))
  const moreIdeas = groups.length && cfg.source !== 'builtin'
    ? SONG_IDEAS.flatMap((g) => g.songs.filter((s) => !owned.has(songKey(s)) && inSongGroups(s, groups)).map((s, at) => ({ ...s, group: g.name, at })))
      .sort((a, b) => a.at - b.at) // takes turns between lists, so 40 songs are a mix
    : []
  const addGroupIdeas = async (ideas) => {
    setAdding({ busy: true, done: 0, failed: 0, of: ideas.length })
    await addIdeas(ideas, (_id, { state }) => {
      if (state !== 'busy') setAdding((a) => ({ ...a, done: a.done + 1, failed: a.failed + (state === 'fail' ? 1 : 0) }))
    })
    setAdding((a) => ({ ...a, busy: false }))
  }
  const eligibleCount = freshSongs(basePool, cfg.mode, []).length
  const historyKey = TUNE_HISTORY[cfg.mode]
  const freshCount = freshSongs(basePool, cfg.mode, getUsed(historyKey)).length
  const unsynced = cfg.mode === 'continue' && cfg.source !== 'builtin' ? mySongs.filter((s) => needsSync(s) && inSongGroups(s, groups)) : []
  const runSync = async () => {
    setSync({ at: 0, of: unsynced.length })
    const out = await syncSongs(code, unsynced, updateSavedOrUpload, (at, of) => setSync({ at, of }))
    setSync({ ...out })
  }
  const canStart = cfg.allowRepeats ? eligibleCount > 0 : freshCount > 0
  const modeName = TUNE_MODES.find((m) => m.id === cfg.mode)?.name

  const start = (e) => {
    e.preventDefault()
    if (!canStart) return
    previewAudio.current?.pause()
    const deck = drawTuneDeck({
      pool: cfg.source === 'mine' ? [] : BUILT_IN_SONGS.filter((s) => inSongGroups(s, groups)),
      mode: cfg.mode,
      count: cfg.rounds,
      usedIds: getUsed(historyKey),
      allowRepeats: Boolean(cfg.allowRepeats),
      customSongs: cfg.source === 'builtin' ? [] : mySongs.filter((s) => inSongGroups(s, groups)),
    })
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
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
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

            {missing.length > 0 && (
              <div className="mt-3 border-2 border-bark bg-mustard/40 p-3 text-sm" role="alert">
                <p><b>{missing.length} {missing.length === 1 ? 'song' : 'songs'} from this device {missing.length === 1 ? 'is' : 'are'} missing from Firebase:</b> {missing.slice(0, 5).map((s) => s.title).join(', ')}{missing.length > 5 && ` and ${missing.length - 5} more`}. If you removed them on another device, delete them here too.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Btn look="main" disabled={restoring} onClick={putBack}>{restoring ? 'Putting back…' : 'Put them back'}</Btn>
                  <Btn disabled={restoring} onClick={() => { forgetMissing(); setMissing([]) }}>Delete them here too</Btn>
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5 border-b-2 border-bark/20 pb-3" role="tablist">
              {[
                ['ideas', 'Song Ideas'],
                ['youtube', 'YouTube Links'],
                ['search', 'Search Songs (Free)'],
                ['upload', 'Upload Audio'],
                ['custom', 'Custom / Lyrics'],
              ].map(([id, label]) => (
                <Btn key={id} look={tab === id ? 'yes' : 'plain'} aria-pressed={tab === id} onClick={() => setTab(id)}>
                  {label}
                </Btn>
              ))}
            </div>

            {tab === 'ideas' && (
              <SongIdeas owned={new Set(mySongs.map(songKey))} previewId={previewId} onPreview={togglePreview} onAdd={addIdeas} />
            )}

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
                <div className={`border-2 border-bark px-3 py-1.5 text-xs font-bold ${cloudAudio.enabled ? 'bg-bottle text-chalk' : 'bg-mustard/40 text-[#17100b]'}`}>
                  {cloudAudio.enabled
                    ? `Cloudflare R2 connected (${cloudAudio.bucket}) — uploaded MP3s stay saved permanently!`
                    : 'Session-only uploads (clears on server restart). Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY on Render for permanent Cloudflare R2 storage.'}
                </div>
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); uploadFiles(e.dataTransfer.files) }}
                  onClick={() => fileInput.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center border-4 border-dashed border-bark px-4 py-7 text-center transition-colors ${dragOver ? 'bg-mustard/50' : 'bg-chalk hover:bg-mustard/25'}`}
                >
                  <input ref={fileInput} type="file" accept="audio/*,.lrc,.txt" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
                  <p className="text-lg font-extrabold">{uploading ? 'Uploading…' : 'Drop MP3 / M4A / WAV (+ optional .lrc / .txt) files here'}</p>
                  <p className="mt-1 text-xs text-bark/75">Name files like <b>Artist - Song Title.mp3</b> + matching <b>.lrc</b> for instant auto-aligned timestamps! Max 15 MB per file.</p>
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
                <label className="block font-bold" htmlFor="yt-links">Paste YouTube links. Songs are added right away.</label>
                <textarea id="yt-links" className={`${small} w-full`} rows={3} disabled={ytBusy}
                  placeholder="One link, many links, or a public playlist"
                  value={ytText} onChange={(e) => setYtText(e.target.value)}
                  onPaste={(e) => {
                    const text = e.clipboardData.getData('text')
                    if (!extractYoutubeLinks(text).length) return
                    e.preventDefault()
                    setYtText(text)
                    addYoutube(text)
                  }} />
                <div className="flex flex-wrap items-center gap-3">
                  <Btn look="main" disabled={ytBusy || !ytText.trim()} onClick={() => addYoutube(ytText)}>{ytBusy ? 'Adding…' : 'Add songs'}</Btn>
                  <span className="text-xs text-bark/75">The title, artist and lyrics are filled in for you. A playlist adds its first 15 songs. Not for Reverse Clip.</span>
                </div>
                {ytErr && <p className="text-sm font-bold text-tomato" role="alert">{ytErr}</p>}
                {ytLog.length > 0 && (
                  <ul className="max-h-64 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk text-sm" aria-live="polite">
                    {ytLog.map((x) => (
                      <li key={x.key} className="px-3 py-1.5">
                        <b className="block truncate">{x.label}</b>
                        <span className={x.state === 'fail' ? 'font-bold text-tomato' : x.state === 'done' ? 'font-bold text-bottle' : 'text-bark/75'}>{x.note || 'Looking it up'}</span>
                      </li>
                    ))}
                  </ul>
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

            {saveErr && <p className="mt-3 text-sm font-bold text-tomato" role="alert">{saveErr}</p>}

            {/* Your Added Songs List */}
            {mySongs.length > 0 && (
              <div className="mt-4 border-t-2 border-bark/20 pt-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold uppercase">
                    Your Added Songs ({findWords.length ? `${shownSongs.length} of ${mySongs.length}` : mySongs.length})
                  </h3>
                  <input type="search" className={`${small} w-full sm:w-72`} placeholder="Search title or artist" aria-label="Search your added songs"
                    value={listFind} onChange={(e) => setListFind(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
                </div>
                {!shownSongs.length && <p className="border-2 border-bark bg-chalk px-3 py-3 text-sm font-bold" role="status">None of your songs match “{listFind.trim()}”.</p>}
                <ul className="max-h-96 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk empty:hidden">
                  {shownSongs.map((s) => {
                    const [badgeLabel, badgeCls] = SOURCE_BADGE[s.source] ?? SOURCE_BADGE[s.kind] ?? ['Song', 'bg-bark text-chalk']
                    return (
                      <li key={s.id} className="px-3 py-1.5 text-sm">
                        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                          <span className={`shrink-0 border border-bark px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${badgeCls}`}>{badgeLabel}</span>
                          <span className="order-first min-w-0 basis-full truncate sm:order-none sm:flex-1 sm:basis-0"><b>{s.title}</b> — {s.artist}</span>
                          <span className={`shrink-0 border border-bark px-1.5 py-0.5 text-[10px] font-extrabold ${hasLyrics(s) ? 'bg-bottle text-chalk' : 'bg-white text-bark/65'}`}>
                            {hasLyrics(s) ? '✓ Lyrics' : 'No lyrics'}
                          </span>
                          {lyricCut(s) && (
                            <span className="shrink-0 border border-bark bg-mustard/60 px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums">
                              {fmtSec(s.continueStartSec ?? 0)}→{fmtSec(s.continueStopSec)}
                            </span>
                          )}
                          {s.kind === 'file' && (
                            <button type="button" onClick={() => togglePreview(s)} className="border border-bark bg-white px-2 py-0.5 text-xs font-bold">
                              {previewId === s.id ? '■' : '▶'}
                            </button>
                          )}
                          {s.source !== 'folder' && (
                            <button type="button" onClick={() => setEditingSongId(editingSongId === s.id ? null : s.id)}
                              className="border border-bark bg-white px-2 py-0.5 text-xs font-bold">
                              Edit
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
            <SongGroupPicker chosen={groups} counts={groupCounts} total={playable.length}
              onChange={(ids) => { patch({ groups: ids }); setAdding(null) }}
              ideas={moreIdeas} adding={adding} onAddIdeas={addGroupIdeas}
              noYear={mySongs.filter((s) => songFacts(s).year === null)} onSaveSong={updateSavedOrUpload} />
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
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-2 border-bark bg-chalk px-3 py-2 text-sm">
              <p className="mr-auto" role="status">
                <b>{freshCount} of {eligibleCount} songs not played yet</b> in {modeName}.
                {!cfg.allowRepeats && freshCount > 0 && freshCount < cfg.rounds && <> This game will have {freshCount} {freshCount === 1 ? 'round' : 'rounds'}.</>}
                {!cfg.allowRepeats && freshCount === 0 && eligibleCount > 0 && <> Add songs, allow repeats, or start the list over.</>}
                {eligibleCount === 0 && (moreIdeas.length ? <> Press Add above to get some.</> : <> Add songs that work in this mini-game.</>)}
              </p>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" className="h-5 w-5 accent-bottle" checked={Boolean(cfg.allowRepeats)} onChange={(e) => patch({ allowRepeats: e.target.checked })} />
                Allow repeats
              </label>
              {freshCount < eligibleCount && <Btn onClick={() => resetGameHistory(historyKey)}>Start list over</Btn>}
            </div>
            {cfg.mode === 'continue' && (unsynced.length > 0 || sync) && (
              <div className="mt-3 border-2 border-bark bg-mustard/40 px-3 py-2 text-sm" role="status">
                {sync?.of ? (
                  <p className="font-bold">Syncing song {sync.at + 1} of {sync.of}. Keep this page open.</p>
                ) : (
                  <>
                    {sync && <p className="font-bold">{sync.done} synced.{sync.failed.length > 0 && ` No clear match for ${sync.failed.slice(0, 6).join(', ')}${sync.failed.length > 6 ? ` and ${sync.failed.length - 6} more` : ''}. Use Edit to set those by ear.`}{sync.stopped && ` ${sync.stopped}`}</p>}
                    {unsynced.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="mr-auto"><b>{unsynced.length} of your songs {unsynced.length === 1 ? 'does' : 'do'} not stop at the missing line yet.</b> Apple clips join this mini-game once synced.</p>
                        <Btn look="main" onClick={runSync}>Sync {unsynced.length} {unsynced.length === 1 ? 'song' : 'songs'}</Btn>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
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

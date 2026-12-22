import { useState } from 'react'
import { SONG_IDEAS } from '../data/songIdeas.js'
import { songKey } from '../data/tuneSongs.js'
import { Btn } from './ui.jsx'

const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const ALL = SONG_IDEAS.flatMap((g) => g.songs.map((s) => ({ ...s, group: g.name })))

// Ready-made list of well-known songs. The host ticks some; `onAdd(songs, report)`
// finds the audio and lyrics, and calls report(trackId, { state, note }) for each.
export function SongIdeas({ owned, previewId, onPreview, onAdd }) {
  const [group, setGroup] = useState(SONG_IDEAS[0].id)
  const [find, setFind] = useState('')
  const [picked, setPicked] = useState(() => new Set())
  const [status, setStatus] = useState({}) // trackId -> { state: 'busy' | 'done' | 'fail', note }
  const [busy, setBusy] = useState(false)

  const words = plain(find).split(/\s+/).filter(Boolean)
  const shown = words.length
    ? ALL.filter((s) => { const text = plain(`${s.title} ${s.artist}`); return words.every((w) => text.includes(w)) })
    : ALL.filter((s) => s.group === SONG_IDEAS.find((g) => g.id === group).name)
  const isOwned = (s) => owned.has(songKey(s))
  const open = shown.filter((s) => !isOwned(s))
  const allTicked = open.length > 0 && open.every((s) => picked.has(s.trackId))

  const setMany = (songs, on) => setPicked((prev) => {
    const next = new Set(prev)
    songs.forEach((s) => (on ? next.add(s.trackId) : next.delete(s.trackId)))
    return next
  })

  const add = async () => {
    const songs = ALL.filter((s) => picked.has(s.trackId) && !isOwned(s))
    setBusy(true)
    setStatus({})
    await onAdd(songs, (trackId, row) => {
      setStatus((prev) => ({ ...prev, [trackId]: row }))
      if (row.state === 'done') setPicked((prev) => new Set([...prev].filter((id) => id !== trackId)))
    })
    setBusy(false)
  }

  const rows = Object.values(status)
  const done = rows.filter((r) => r.state === 'done').length
  const failed = rows.filter((r) => r.state === 'fail').length

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {SONG_IDEAS.map((g) => (
          <button key={g.id} type="button" aria-pressed={!words.length && group === g.id}
            onClick={() => { setGroup(g.id); setFind('') }}
            className={`border-2 border-bark px-2.5 py-1 text-sm font-bold ${!words.length && group === g.id ? 'bg-mustard text-[#17100b]' : 'bg-white hover:bg-mustard/35'}`}>
            {g.name}
          </button>
        ))}
      </div>
      <input className="w-full border-2 border-bark bg-white px-2 py-1 text-base font-bold" type="search"
        aria-label="Find a song or artist in all groups" placeholder="Find a song or artist in all groups"
        value={find} onChange={(e) => setFind(e.target.value)} />

      {shown.length === 0 ? (
        <p className="text-sm font-bold">Not in this list. Try the Search Songs or YouTube Links tab.</p>
      ) : (
        <>
          <label className={`flex w-fit items-center gap-2 text-sm font-bold ${open.length ? '' : 'opacity-60'}`}>
            <input type="checkbox" className="h-5 w-5 accent-bottle" disabled={busy || !open.length} checked={allTicked}
              onChange={(e) => setMany(open, e.target.checked)} />
            {open.length ? `Tick all ${open.length}` : 'You have all of these'}
          </label>
          <ul className="grid max-h-80 grid-cols-1 overflow-auto border-2 border-bark bg-chalk sm:grid-cols-2">
            {shown.map((s) => {
              const st = status[s.trackId]
              const have = isOwned(s)
              const note = st?.note || (have ? 'In your songs' : '')
              return (
                <li key={s.trackId} className="flex min-w-0 items-center gap-2 border-b-2 border-bark/15 px-2 py-1.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-bottle" disabled={busy || have}
                      checked={have || picked.has(s.trackId)} onChange={(e) => setMany([s], e.target.checked)} />
                    <span className="min-w-0 leading-tight">
                      <b className="block truncate">{s.title}</b>
                      <span className="block truncate text-xs text-bark/75">{s.artist}</span>
                      {note && <span className={`block text-xs font-bold ${st?.state === 'fail' ? 'text-tomato' : 'text-bottle'}`}>{note}</span>}
                    </span>
                  </label>
                  <button type="button" onClick={() => onPreview(s)} aria-label={`${previewId === s.id ? 'Stop' : 'Listen to'} ${s.title}`}
                    className="shrink-0 border-2 border-bark bg-white px-2 py-0.5 text-sm font-extrabold">
                    {previewId === s.id ? '■' : '▶'}
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Btn look="main" disabled={busy || !picked.size} onClick={add}>
          {busy ? 'Adding…' : picked.size ? `Add ${picked.size} ${picked.size === 1 ? 'song' : 'songs'}` : 'Add songs'}
        </Btn>
        {picked.size > 0 && !busy && <Btn onClick={() => setPicked(new Set())}>Untick all</Btn>}
        <span className="text-sm font-bold" role="status">
          {busy ? `${done + failed} of ${rows.length} done` : rows.length > 0 && `${done} added${failed ? `, ${failed} could not be added` : ''}.`}
        </span>
      </div>
      <p className="text-xs text-bark/75">Real 30-second clips from Apple. Lyrics are added when they can be found.</p>
    </div>
  )
}

import { useState } from 'react'
import { SONG_GROUPS, songFacts } from '../data/songGroups.js'
import { Btn } from './ui.jsx'

const ORIGINS = [['opm', 'OPM'], ['world', 'International'], ['kpop', 'K-pop']]

function YearRow({ song, onSave }) {
  const [year, setYear] = useState('')
  const [origin, setOrigin] = useState(() => { const { from } = songFacts(song); return from === 'folk' ? 'world' : from })
  const ok = /^(19[2-9]\d|20\d\d)$/.test(year)
  return (
    <li className="flex flex-wrap items-center gap-2 px-2 py-1.5">
      <span className="min-w-0 flex-1 basis-40 truncate"><b>{song.title}</b> — {song.artist}</span>
      <input className="w-20 border-2 border-bark bg-white px-2 py-1 font-bold" inputMode="numeric" maxLength={4} placeholder="Year"
        aria-label={`Year of ${song.title}`} value={year} onChange={(e) => setYear(e.target.value)} />
      <select className="border-2 border-bark bg-white px-1 py-1 font-bold" aria-label={`Kind of song for ${song.title}`} value={origin} onChange={(e) => setOrigin(e.target.value)}>
        {ORIGINS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <Btn disabled={!ok} onClick={() => onSave({ ...song, year, origin })}>Save</Btn>
    </li>
  )
}

// `counts` holds how many playable songs each group has right now.
export function SongGroupPicker({ chosen, counts, total, onChange, ideas, adding, onAddIdeas, noYear, onSaveSong }) {
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  const chip = (on) => `border-2 border-bark px-2.5 py-1 text-sm font-bold ${on ? 'bg-mustard text-[#17100b]' : 'bg-white hover:bg-mustard/35'}`
  return (
    <div className="mb-4 border-b-2 border-bark/20 pb-4">
      <h2 className="font-sign text-3xl">Which songs?</h2>
      <p className="mt-1 text-sm">Pick what your players know. Choose more than one to mix them.</p>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Song groups">
        <button type="button" aria-pressed={!chosen.length} className={chip(!chosen.length)} onClick={() => onChange([])}>All songs ({total})</button>
        {SONG_GROUPS.map((g) => (
          <button key={g.id} type="button" aria-pressed={chosen.includes(g.id)} className={chip(chosen.includes(g.id))} onClick={() => toggle(g.id)}>
            {g.name} ({counts[g.id]})
          </button>
        ))}
      </div>
      {chosen.length > 0 && (ideas.length > 0 || adding) && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-2 border-bark bg-chalk px-3 py-2 text-sm" role="status">
          <p className="mr-auto">
            {adding?.busy ? <b>Adding songs: {adding.done} of {adding.of} done</b> : (
              <>
                {adding && <b>{adding.done - adding.failed} added{adding.failed ? `, ${adding.failed} could not be added` : ''}. </b>}
                {ideas.length > 0 && <>Song Ideas has <b>{ideas.length} more</b> for this choice.</>}
              </>
            )}
          </p>
          {ideas.length > 0 && !adding?.busy && <Btn look="main" onClick={() => onAddIdeas(ideas.slice(0, 40))}>Add {ideas.length > 40 ? '40 of them' : 'them'}</Btn>}
        </div>
      )}
      {noYear.length > 0 && (
        <details className="mt-3 border-2 border-bark bg-white px-3 py-2 text-sm">
          <summary className="font-bold">{noYear.length} of your songs {noYear.length === 1 ? 'has' : 'have'} no year, so the decade groups skip {noYear.length === 1 ? 'it' : 'them'}</summary>
          <ul className="mt-2 max-h-64 divide-y-2 divide-bark/15 overflow-auto border-2 border-bark bg-chalk">
            {noYear.map((s) => <YearRow key={s.id} song={s} onSave={onSaveSong} />)}
          </ul>
        </details>
      )}
    </div>
  )
}

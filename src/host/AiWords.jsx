import { useState } from 'react'
import { cleanWords, wordId } from '../data/henyoWords.js'
import { Btn, NumberField } from './ui.jsx'

const WHY = {
  'no-key': 'AI is off. Set GROQ_API_KEY on the server, or type the words yourself.',
  limit: 'The free AI limit was reached. Try again in a minute.',
  timeout: 'The AI took too long. Try again.',
  'bad-key': 'The AI key was refused. Check GROQ_API_KEY on the server.',
}
const LANGS = [['mix', 'Tagalog and English'], ['tl', 'Tagalog'], ['en', 'English'], ['ceb', 'Bisaya']]
const LEVELS = [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]
const box = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'

// Asks the AI for words about `category`. `avoid` holds the words already there.
export function AiWords({ category, onCategory, avoid, code, enabled, onWords }) {
  const [count, setCount] = useState(20)
  const [lang, setLang] = useState('mix')
  const [level, setLevel] = useState('medium')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const make = async () => {
    setBusy(true)
    setNote('')
    const res = await fetch('/api/words', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-host-code': code },
      body: JSON.stringify({ category: category.trim(), count, lang, level, avoid: avoid.slice(-300).map((w) => w.slice(0, 40)) }),
      signal: AbortSignal.timeout(30000),
    }).then((r) => r.json()).catch(() => ({ ok: false }))
    setBusy(false)
    if (!res.ok) return setNote(WHY[res.reason] ?? 'The AI is not available right now. Try again, or type the words yourself.')
    const have = new Set(avoid.map(wordId))
    const words = cleanWords(res.words).filter((w) => !have.has(wordId(w)))
    onWords(words)
    setNote(`Added ${words.length} ${words.length === 1 ? 'word' : 'words'}. Check them and remove any you don’t like.`)
  }

  if (!enabled) return <p className="text-sm font-bold">{WHY['no-key']}</p>
  return (
    <div>
      <div className="flex flex-wrap items-end gap-2">
        {onCategory && (
          <label className="min-w-48 flex-1 text-sm font-bold">About
            <input className={`${box} mt-1 block w-full`} maxLength={60} placeholder="For example, 90s cartoons" value={category} onChange={(e) => onCategory(e.target.value)} />
          </label>
        )}
        <label className="text-sm font-bold">How many
          <NumberField className="mt-1 block w-16" min={1} max={40} value={count} onCommit={setCount} />
        </label>
        <label className="text-sm font-bold">Language
          <select className={`${box} mt-1 block`} value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <label className="text-sm font-bold">Level
          <select className={`${box} mt-1 block`} value={level} onChange={(e) => setLevel(e.target.value)}>{LEVELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <Btn look="yes" disabled={busy || !category.trim()} onClick={make}>{busy ? 'Making words…' : 'Make words with AI'}</Btn>
      </div>
      <p className="mt-2 min-h-5 text-sm font-bold" role="status">{note}</p>
    </div>
  )
}

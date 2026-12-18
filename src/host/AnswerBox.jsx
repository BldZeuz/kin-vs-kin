import { useRef, useState } from 'react'
import { currentSurvey } from '../game/engine.js'
import { matchAnswer } from '../game/match.js'
import { askJudge, toItem, WHY } from './judge.js'
import { Btn } from './ui.jsx'

const HOW = { exact: 'Match', close: 'Close spelling', ai: 'AI says it matches' }

// Enter checks the answer, Enter again confirms. Nothing typed here is sent to the TV.
export function AnswerBox({ c, dispatch, code, ai }) {
  const survey = currentSurvey(c)
  const [guess, setGuess] = useState('')
  const [verdict, setVerdict] = useState(null)
  const asking = useRef(0)
  const missLabel = c.phase === 'play' ? 'Strike' : 'Not on the board'
  const miss = () => dispatch({ type: 'RULE', index: null })

  const decide = (index, how, note) => {
    if (index !== null && c.revealed[index]) setVerdict({ index: null, repeat: survey.answers[index].text })
    else if (index !== null && c.tiebreak && index !== 0) setVerdict({ index: null, note: `That is number ${index + 1}. Only the top answer counts.` })
    else setVerdict({ index, how, note })
  }
  const check = async () => {
    const local = matchAnswer(guess, survey.answers)
    if (local.index !== null || !ai) return decide(local.index, local.how)
    const ticket = ++asking.current
    setVerdict({ checking: true })
    const r = await askJudge([toItem(survey, guess)], code)
    if (ticket === asking.current) decide(r.ok ? r.results[0] : null, 'ai', r.ok ? undefined : WHY[r.reason])
  }
  const submit = (e) => {
    e.preventDefault()
    if (!guess.trim() || verdict?.checking) return
    if (!verdict) check()
    else if (verdict.repeat) { setGuess(''); setVerdict(null) }
    else dispatch({ type: 'RULE', index: verdict.index })
  }
  const type = (e) => {
    asking.current++
    setGuess(e.target.value)
    setVerdict(null)
    if (c.clock && c.clock.since !== null) dispatch({ type: 'PAUSE' })
  }

  return (
    <form onSubmit={submit} className="mt-5">
      <label className="block font-bold">Type their answer (hidden from the TV)
        <input autoFocus autoComplete="off" value={guess} onChange={type} maxLength={80} placeholder="What did they say?"
          className="mt-1 w-full border-4 border-bark bg-white px-4 py-3 text-3xl font-bold placeholder:font-medium placeholder:text-bark/60" />
      </label>
      <div className="mt-3 flex min-h-16 flex-wrap items-center gap-3 text-xl" aria-live="polite">
        {!verdict && <><Btn big type="submit" disabled={!guess.trim()}>Check answer</Btn><Btn big onClick={miss}>{missLabel}</Btn></>}
        {verdict?.checking && <span className="font-bold">Asking the AI judge...</span>}
        {verdict?.repeat && <><span><b>{verdict.repeat}</b> is already up.</span><Btn big type="submit">Try again</Btn><Btn big look="main" onClick={miss}>{missLabel}</Btn></>}
        {verdict && !verdict.checking && verdict.index !== null && (
          <><Btn big look="yes" type="submit">Reveal &ldquo;{survey.answers[verdict.index].text}&rdquo;</Btn><span>{HOW[verdict.how]}</span><Btn onClick={miss}>Rule it wrong</Btn></>
        )}
        {verdict && verdict.index === null && !verdict.repeat && (
          <><Btn big look="main" type="submit">{missLabel}</Btn><span>{verdict.note ?? 'No match found.'} To accept it, pick an answer from the list.</span></>
        )}
      </div>
    </form>
  )
}

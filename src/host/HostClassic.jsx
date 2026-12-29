import { useCallback, useEffect } from 'react'
import { bankOf, currentSurvey, multiplier } from '../game/engine.js'
import { LANGS } from '../data/lang.js'
import { paint } from '../components/palette.js'
import { Person } from '../art/Person.jsx'
import { AnswerBox } from './AnswerBox.jsx'
import { TvPreview } from './TvPreview.jsx'
import { Btn, HostClock } from './ui.jsx'

function Prompt({ c, buzzers, dispatch, onQuick, code, ai }) {
  const name = (i) => c.families[i].name
  const at = (i) => c.families[i].players[c.pair % c.families[i].players.length]
  useEffect(() => {
    if (c.phase !== 'buzz') return
    const key = (e) => {
      const k = e.key.toLowerCase()
      if ((k === 'a' || k === 'l') && !e.repeat && !e.ctrlKey && !e.metaKey) {
        e.preventDefault() // keep the letter out of the answer box that opens next
        dispatch({ type: 'BUZZ', family: k === 'a' ? 0 : 1 })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [c.phase, dispatch])
  const title = 'text-2xl font-bold'

  switch (c.phase) {
    case 'intro':
      return (
        <>
          <h2 className={title}>{c.tiebreak ? 'Scores are level. One question, top answer only.' : `Call up ${at(0)} and ${at(1)}.`}</h2>
          <Btn key="show" autoFocus look="main" big className="mt-5" onClick={() => dispatch({ type: 'SHOW_QUESTION' })}>Show question on TV</Btn>
        </>
      )
    case 'buzz':
      return (
        <>
          <h2 className={title}>Who called first?</h2>
          {buzzers.some(Boolean) && (
            <p className="mt-1 text-lg" role="status">{buzzers.every(Boolean) ? 'Both phone buzzers are live. You can also tap here.' : `Only the ${name(buzzers[0] ? 0 : 1)} buzzer is connected. Tap here for the other family.`}</p>
          )}
          <div className="mt-5 grid grid-cols-2 gap-4">
            {[0, 1].map((i) => {
              const { hex, ink } = paint(c.families[i].color)
              return (
                <button key={i} onClick={() => dispatch({ type: 'BUZZ', family: i })} style={{ background: hex, color: ink }}
                  className="flex flex-col items-center overflow-hidden border-4 border-bark px-3 pt-4 text-2xl font-extrabold shadow-[5px_5px_0_#2e1d14] active:translate-1 active:shadow-none">
                  {at(i)}<span className="block text-base font-bold">{name(i)}, key {i ? 'L' : 'A'}</span>
                  <span className="-mb-9 mt-3"><Person seed={i * 5 + (c.pair % c.families[i].players.length) + 1} size={84} /></span>
                </button>
              )
            })}
          </div>
        </>
      )
    case 'choose':
      return (
        <>
          <h2 className={title}>{name(c.winner)} won the face-off. Play or pass?</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            <Btn key="play" autoFocus look="yes" big onClick={() => dispatch({ type: 'CHOOSE', play: true })}>Play</Btn>
            <Btn big onClick={() => dispatch({ type: 'CHOOSE', play: false })}>Pass to {name(1 - c.winner)}</Btn>
          </div>
        </>
      )
    case 'award': {
      const hidden = c.revealed.filter((r) => !r).length
      const reason = c.award.how === 'steal' ? 'Steal succeeded!'
        : c.award.how === 'defend' ? 'Steal missed — bank defended!'
          : 'Board cleared!'
      return (
        <>
          <p className="font-bold text-tomato">{reason}</p>
          <h2 className={title}>{name(c.award.family)} gets {c.award.points} points.</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            {hidden > 0 && <Btn key="rest" autoFocus look="main" big onClick={() => dispatch({ type: 'REVEAL_NEXT' })}>Reveal next leftover ({hidden})</Btn>}
            <Btn key={hidden ? 'skip' : 'next'} autoFocus={!hidden} look={hidden ? 'plain' : 'main'} big onClick={() => dispatch({ type: 'NEXT' })}>{c.round < 2 ? `Go to round ${c.round + 2}` : 'Finish game'}</Btn>
          </div>
        </>
      )
    }
    case 'over':
      return (
        <>
          <h2 className={title}>{name(c.champion)} wins!</h2>
          <div className="mt-5 flex flex-wrap gap-3">
            <Btn autoFocus look="main" big onClick={onQuick}>Continue to Quick Five</Btn>
            <Btn big onClick={() => dispatch({ type: 'QUIT' })}>Back to menu</Btn>
          </div>
        </>
      )
    default: {
      const heading = c.phase === 'steal' ? `${name(c.stealing)} gets one chance to steal.`
        : c.phase === 'play' ? `${c.families[c.control].players[c.turn]} answers for ${name(c.control)}.`
          : `${at(c.answering)} answers for ${name(c.answering)}.`
      // A new key per turn gives each player an empty, focused box.
      const turn = [c.round, c.tiebreak, c.phase, c.pair, c.answering, c.turn, c.strikes, c.revealed.join()].join('-')
      return <><h2 className={title}>{heading}</h2><AnswerBox key={turn} c={c} dispatch={dispatch} code={code} ai={ai} /></>
    }
  }
}

function ScoreStrip({ c }) {
  const onTurn = { steal: c.stealing, play: c.control }[c.phase]
  const family = (i) => {
    const { hex, ink } = paint(c.families[i].color)
    return (
      <div className={`flex min-w-0 items-center justify-between gap-2 px-4 py-2 ${i ? 'flex-row-reverse' : ''}`} style={{ background: hex, color: ink }}>
        <div className={`min-w-0 ${i ? 'text-right' : ''}`}>
          <div className="truncate text-xl font-extrabold">{c.families[i].name}</div>
          <div className="text-sm font-bold">{c.phase === 'award' && c.award?.family === i ? `Won round (+${c.award.points})` : onTurn === i ? (c.phase === 'steal' ? 'Stealing' : 'Has the board') : 'Score'}</div>
        </div>
        <div className="text-5xl font-extrabold tabular-nums">{c.families[i].score}</div>
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 border-4 border-bark sm:grid-cols-[1fr_auto_1fr]">
      {family(0)}
      <div className="order-last col-span-2 flex items-center justify-center gap-6 border-t-4 border-bark bg-white px-5 py-1 sm:order-none sm:col-span-1 sm:border-x-4 sm:border-t-0">
        <div className="text-center"><div className="text-sm font-bold">Bank{multiplier(c) > 1 && `, pays x${multiplier(c)}`}</div><div className="text-3xl font-extrabold tabular-nums">{bankOf(c)}</div></div>
        <div className="text-center"><div className="text-sm font-bold">Strikes</div>
          <div className="mt-1 flex gap-1.5" role="img" aria-label={`${c.strikes} of 3 strikes`}>{[0, 1, 2].map((i) => <span key={i} className={`flex h-7 w-7 items-center justify-center border-2 border-bark text-lg leading-none font-extrabold ${i < c.strikes ? 'animate-stick bg-tomato text-chalk' : 'text-bark/25'}`}>✕</span>)}</div></div>
      </div>
      {family(1)}
    </div>
  )
}

function AnswerSheet({ c, survey, dispatch }) {
  const ruling = ['answer', 'play', 'steal'].includes(c.phase)
  return (
    <section className="border-4 border-bark bg-white">
      <h2 className="bg-bark px-4 py-2 text-lg font-bold text-chalk">Answer sheet, for your eyes only</h2>
      <ol>
        {survey.answers.map((a, i) => (
          <li key={i} className={`flex items-center gap-3 border-b-2 border-bark/15 px-3 py-1.5 last:border-0 ${c.revealed[i] ? 'bg-mustard/30' : ''}`}>
            <span className="w-8 text-right text-xl font-extrabold tabular-nums">{a.points}</span>
            <span className="min-w-0 flex-1 leading-tight"><b className="text-lg">{a.text}</b>{a.also.length > 0 && <span className="block truncate text-sm" title={a.also.join(', ')}>{a.also.join(', ')}</span>}</span>
            {c.revealed[i] ? <span className="px-3 font-bold">Shown</span>
              : <Btn disabled={!ruling || (c.tiebreak && i > 0)} aria-label={`Accept ${a.text}`} onClick={() => dispatch({ type: 'RULE', index: i })}>Accept</Btn>}
          </li>
        ))}
      </ol>
    </section>
  )
}

export function HostClassic({ state, buzzers, dispatch, code, ai, onQuick }) {
  const c = state.classic
  const survey = currentSurvey(c)
  const raw = c.surveys[c.tiebreak ? 3 : c.round]
  const lang = c.lang ?? 'en'
  const canTranslate = Boolean(raw?.byLang)
  const playing = c.phase === 'play'
  const expire = useCallback(() => { if (playing) dispatch({ type: 'RULE', index: null }) }, [playing, dispatch])
  return (
    <div className="mx-auto max-w-7xl px-4 py-5">
      <ScoreStrip c={c} />
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_400px] lg:grid-rows-[auto_1fr]">
        <section className="min-w-0">
          <div className="flex flex-col gap-3 border-b-4 border-bark pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-tomato">{c.tiebreak ? 'Tie-breaker' : `Round ${c.round + 1} of 3`}, read aloud</p>
              {canTranslate && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Display language">
                  {LANGS.map((l) => (
                    <Btn key={l.id} look={lang === l.id ? 'yes' : 'plain'} aria-pressed={lang === l.id}
                      onClick={() => dispatch({ type: 'SET_LANG', lang: l.id })}>
                      {l.label}
                    </Btn>
                  ))}
                  {lang !== 'en' && (
                    <Btn look={c.showEn ? 'yes' : 'plain'} aria-pressed={Boolean(c.showEn)}
                      onClick={() => dispatch({ type: 'TOGGLE_EN_SUB' })}>
                      {c.showEn ? 'English shown on TV' : 'Show English on TV'}
                    </Btn>
                  )}
                </div>
              )}
            </div>
            <div>
              <p className="text-3xl leading-tight font-extrabold text-balance">{survey.question}</p>
              {lang !== 'en' && raw?.byLang?.en?.question && (
                <p className="mt-1 text-lg font-bold text-bark/75">English: {raw.byLang.en.question}</p>
              )}
            </div>
          </div>
          <div className="pt-5">
            {c.clock && <div className="mb-4"><HostClock clock={c.clock} dispatch={dispatch} onExpire={expire} /></div>}
            <Prompt c={c} buzzers={buzzers} dispatch={dispatch} onQuick={onQuick} code={code} ai={ai} />
          </div>
        </section>
        <aside className="lg:row-span-2">
          <AnswerSheet c={c} survey={survey} dispatch={dispatch} />
        </aside>
        <TvPreview state={state} className="max-w-[620px]" />
      </div>
    </div>
  )
}

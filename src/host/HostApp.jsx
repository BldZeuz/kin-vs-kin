import { useCallback, useEffect, useRef, useState } from 'react'
import { SOUNDBOARD_CUES } from '../audio/sfx.js'
import { FINAL_CLUES, JEOPARDY_CATEGORIES } from '../data/jeopardyQuestions.js'
import { millionaireQuestions } from '../data/millionaireQuestions.js'
import { quickQuestions } from '../data/quickQuestions.js'
import { surveys } from '../data/surveys.js'
import { allGroups, henyoDeck, loadWordEdits } from '../data/henyoWords.js'
import { HostHenyo } from './HostHenyo.jsx'
import { BUILT_IN_SONGS, freshSongs, TUNE_HISTORY, TUNE_MODES } from '../data/tuneSongs.js'
import { gameById, SITE } from '../games.js'
import { useGame, useHostCode, useHostSync } from '../sync/useHost.js'
import { BuzzerSetup } from './BuzzerSetup.jsx'
import { getUsed, resetGameHistory, subscribeHistory, syncHistoryFromServer } from './history.js'
import { HostBingo } from './HostBingo.jsx'
import { HostClassic } from './HostClassic.jsx'
import { HostDeal } from './HostDeal.jsx'
import { HostJeopardy } from './HostJeopardy.jsx'
import { HostMillionaire } from './HostMillionaire.jsx'
import { HostQuick } from './HostQuick.jsx'
import { HostTune } from './HostTune.jsx'
import { Menu } from './Menu.jsx'
import { readLocalSaved } from './savedSongs.js'
import { Btn } from './ui.jsx'

function CodeForm({ onCode, wrong }) {
  const [value, setValue] = useState('')
  return (
    <form className="mx-auto my-12 max-w-md border-4 border-bark bg-white p-8 shadow-[10px_10px_0_#2e1d14]" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onCode(value.trim().toUpperCase()) }}>
      <h1 className="font-sign text-5xl text-tomato">{SITE}</h1>
      <label className="mt-6 block text-lg font-bold">Host code
        <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} maxLength={40} autoComplete="off" autoCapitalize="characters" className="mt-1 w-full border-4 border-bark bg-white px-4 py-3 text-3xl font-bold uppercase" />
      </label>
      {wrong && <p className="mt-3 font-bold text-tomato" role="alert">That code did not work. Check it and try again.</p>}
      <p className="my-4">This is the HOST_CODE you chose, or the code printed where the game was started. For the TV, open <a className="font-bold underline" href="/board">the board</a> instead.</p>
      <Btn look="main" big type="submit">Host from this device</Btn>
    </form>
  )
}

function Soundboard({ state, dispatch, customCount }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])
  const musicOn = state.music ?? true
  return (
    <div ref={box} className="relative">
      <Btn aria-expanded={open} onClick={() => setOpen((x) => !x)}>SFX</Btn>
      {open && (
        <div className="fixed top-14 right-4 z-50 w-[min(340px,calc(100vw-2rem))] border-4 border-bark bg-chalk p-4 text-bark shadow-[8px_8px_0_#17100b] sm:absolute sm:top-full sm:right-0 sm:mt-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-sign text-xl leading-none text-tomato">TV Soundboard</h2>
            <button type="button" className="text-sm font-bold underline" onClick={() => setOpen(false)}>Done</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SOUNDBOARD_CUES.map(([key, label]) => (
              <Btn key={key} onClick={() => dispatch({ type: 'SOUND', sound: key })}>{label}</Btn>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t-2 border-bark/20 pt-3">
            <span className="text-sm font-bold">Tension music</span>
            <Btn look={musicOn ? 'yes' : 'plain'} aria-pressed={musicOn} onClick={() => dispatch({ type: 'TOGGLE_MUSIC' })}>
              {musicOn ? 'On' : 'Off'}
            </Btn>
          </div>
          <p className="mt-2.5 text-xs text-bark/80">
            {customCount > 0
              ? `${customCount} custom audio file${customCount > 1 ? 's' : ''} loaded from public/sounds.`
              : 'Drop .mp3/.wav/.ogg files in public/sounds/ to use custom sounds.'}
          </p>
        </div>
      )}
    </div>
  )
}

function HistoryPopover({ historyStatus, cloudSetUp }) {
  const [open, setOpen] = useState(false)
  const [confirmAll, setConfirmAll] = useState(false)
  const [tick, setTick] = useState(0)
  const box = useRef(null)

  useEffect(() => subscribeHistory(() => setTick((t) => t + 1)), [])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); setConfirmAll(false) } }
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) { setOpen(false); setConfirmAll(false) } }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])

  const freshCount = (pool, game) => {
    const used = new Set(getUsed(game))
    return pool.filter((q) => !used.has(q.id)).length
  }

  // Re-read counts whenever subscribeHistory ticks
  void tick
  const songs = open ? [...readLocalSaved(), ...BUILT_IN_SONGS] : []
  const wordDeck = open ? henyoDeck(allGroups(loadWordEdits()), getUsed('henyo')) : { deck: [], fresh: 0 }
  const rows = [
    { label: 'Kin vs. Kin', detail: `${freshCount(surveys, 'classic')} / ${surveys.length} fresh`, keys: 'classic' },
    { label: 'Quick Five', detail: `${freshCount(quickQuestions, 'quick')} / ${quickQuestions.length} fresh`, keys: 'quick' },
    { label: 'Top of the Block', detail: `${freshCount(millionaireQuestions, 'climb')} / ${millionaireQuestions.length} fresh`, keys: 'climb' },
    { label: 'Block Trivia', detail: `${freshCount(JEOPARDY_CATEGORIES, 'jeopardyCats')} / ${JEOPARDY_CATEGORIES.length} cats · ${freshCount(FINAL_CLUES, 'jeopardyFinal')} / ${FINAL_CLUES.length} final`, keys: ['jeopardyCats', 'jeopardyFinal'] },
    ...TUNE_MODES.map((m) => ({
      label: `Videoke: ${m.name}`,
      detail: `${freshSongs(songs, m.id, getUsed(TUNE_HISTORY[m.id])).length} / ${freshSongs(songs, m.id, []).length} songs fresh`,
      keys: TUNE_HISTORY[m.id],
    })),
    { label: 'Oo, Hindi, Pwede!', detail: `${wordDeck.fresh} / ${wordDeck.deck.length} words fresh`, keys: 'henyo' },
  ]

  return (
    <div ref={box} className="relative">
      <Btn aria-expanded={open} onClick={() => setOpen((x) => !x)}>History</Btn>
      {open && (
        <div className="fixed top-14 right-4 z-50 w-[min(360px,calc(100vw-2rem))] border-4 border-bark bg-chalk p-4 text-bark shadow-[8px_8px_0_#17100b] sm:absolute sm:top-full sm:right-0 sm:mt-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-sign text-xl leading-none text-blue">Played History</h2>
            <button type="button" className="text-sm font-bold underline" onClick={() => { setOpen(false); setConfirmAll(false) }}>Done</button>
          </div>
          <div className={`mb-3 border-2 border-bark px-2.5 py-1.5 text-xs font-bold ${historyStatus.cloud ? 'bg-bottle text-chalk' : 'bg-white text-bark'}`}>
            {historyStatus.cloud
              ? `Cloud sync: Firebase (${historyStatus.projectId || 'famfued'})`
              : !cloudSetUp ? 'Saved in this browser only. Set FIREBASE_SERVICE_ACCOUNT on Render to sync across devices.'
                : historyStatus.error === 'no-database' ? 'Firebase is connected, but it has no Firestore database yet. Create one in the Firebase console. Saved in this browser until then.'
                  : 'Firebase is set up but not answering. Check FIREBASE_SERVICE_ACCOUNT. Saved in this browser until then.'}
          </div>
          <ul className="max-h-[50vh] divide-y-2 divide-bark/15 overflow-auto pr-1">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold">{row.label}</div>
                  <div className="text-xs font-bold text-bark/75 tabular-nums">{row.detail}</div>
                </div>
                <Btn onClick={() => resetGameHistory(row.keys)}>Reset</Btn>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t-2 border-bark/20 pt-3">
            {!confirmAll ? (
              <Btn className="w-full" onClick={() => setConfirmAll(true)}>Reset all history</Btn>
            ) : (
              <div className="flex gap-2">
                <Btn className="flex-1" look="main" onClick={() => { resetGameHistory('all'); setConfirmAll(false) }}>Confirm reset all</Btn>
                <Btn onClick={() => setConfirmAll(false)}>Cancel</Btn>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function TopBar({ state, dispatch, status, info, game, customSounds, historyStatus }) {
  const [leaving, setLeaving] = useState(false)
  const playing = state.screen !== 'menu'
  return (
    <header className="border-b-4 border-[#17100b] bg-night text-chalk" style={game && { background: game.bg, color: game.ink }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
        <span className="mr-3 font-sign text-2xl" style={{ color: game?.ink ?? '#ffd36b' }}>{game?.name ?? SITE}</span>
        <Btn look={status.boards ? 'plain' : 'main'} onClick={() => window.open('/board', 'kvk-board', 'popup,width=1280,height=720')}>Open TV board</Btn>
        <span className="mr-auto px-1" role="status">
          {!status.online ? 'Connecting...' : status.boards ? `${status.boards} TV board${status.boards > 1 ? 's' : ''} connected` : 'No TV board connected'}
          {info && !['millionaire', 'deal', 'jeopardy', 'tune', 'henyo', 'bingo'].includes(game?.id) && <span className="hidden sm:inline">. AI judge {info.ai ? 'on' : 'off'}.</span>}
        </span>
        {info && (!game || ['classic', 'jeopardy', 'tune'].includes(game.id)) && (
          <BuzzerSetup info={info} counts={status.buzzers} families={state.screen === 'jeopardy' ? state.jeopardy?.players : state.screen === 'tune' ? state.tune?.players : state.classic?.families} />
        )}
        {playing && state.screen !== 'bingo' && <Btn disabled={!state.past.length} onClick={() => dispatch({ type: 'UNDO' })}>Undo</Btn>}
        {(!game || game.id === 'bingo') && <Btn onClick={() => window.open('/statistics', 'kvk-stats')}>{game ? 'Statistics' : 'Bingo statistics'}</Btn>}
        <HistoryPopover historyStatus={historyStatus} cloudSetUp={Boolean(info?.cloudHistory)} />
        <Soundboard state={state} dispatch={dispatch} customCount={customSounds} />
        <Btn aria-pressed={state.muted} onClick={() => dispatch({ type: 'MUTE' })}>{state.muted ? 'Sound is off' : 'Sound is on'}</Btn>
        {playing && !leaving && <Btn onClick={() => setLeaving(true)}>Quit game</Btn>}
        {playing && leaving && <><Btn look="main" onClick={() => { setLeaving(false); dispatch({ type: 'QUIT' }) }}>End this game</Btn><Btn onClick={() => setLeaving(false)}>Keep playing</Btn></>}
      </div>
      {!status.boards && info?.boards.length > 0 && (
        <p className="mx-auto max-w-7xl px-4 pb-2.5 text-sm">{info.hosted ? 'On the TV, open ' : 'TV on the same Wi-Fi? Open '}{info.boards.map((b, i) => <span key={b}>{i > 0 && ' or '}<b className="select-all">{b}</b></span>)} in its browser.</p>
      )}
    </header>
  )
}

export default function HostApp() {
  const { code, needed, save } = useHostCode()
  const [wrong, setWrong] = useState(false)
  const forget = useCallback(() => { setWrong(true); save(null) }, [save])
  const [state, dispatch] = useGame()
  const status = useHostSync(state, code, forget, dispatch)
  const [info, setInfo] = useState(null)
  const [historyStatus, setHistoryStatus] = useState({ cloud: false, projectId: null })
  const [customSounds, setCustomSounds] = useState(0)
  const [quickNames, setQuickNames] = useState(null)
  const [millionaireConfig, setMillionaireConfig] = useState(null)
  const [dealConfig, setDealConfig] = useState(null)
  const [jeopardyConfig, setJeopardyConfig] = useState(null)
  const [tuneConfig, setTuneConfig] = useState(null)
  const [henyoConfig, setHenyoConfig] = useState(null)

  const setup = quickNames ? 'quick' : millionaireConfig ? 'millionaire' : dealConfig ? 'deal' : jeopardyConfig ? 'jeopardy' : tuneConfig ? 'tune' : henyoConfig ? 'henyo' : null
  const game = gameById(setup ?? (state.screen === 'menu' ? state.lobby : state.screen))
  useEffect(() => { document.title = `${game?.name ?? SITE}: host` }, [game])
  useEffect(() => {
    fetch('/api/sounds').then((r) => (r.ok ? r.json() : null)).then((d) => setCustomSounds(Object.keys(d?.files ?? {}).length)).catch(() => {})
  }, [])
  useEffect(() => {
    if (!code) return
    fetch('/api/info', { headers: { 'x-host-code': code } }).then((r) => (r.ok ? r.json() : null)).then(setInfo).catch(() => {})
    syncHistoryFromServer(code).then((res) => setHistoryStatus({ cloud: Boolean(res?.cloud), projectId: res?.projectId ?? null, error: res?.error }))
  }, [code])

  if (needed) return <CodeForm onCode={save} wrong={wrong} />
  if (status.replaced) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-3xl font-extrabold">The game is being hosted in another window.</h1>
        <Btn look="main" big className="mt-6" onClick={() => location.reload()}>Host from here instead</Btn>
      </div>
    )
  }
  const act = (action) => {
    if (action.type.startsWith('START') || action.type === 'QUIT') {
      setQuickNames(null)
      setMillionaireConfig(null)
      setDealConfig(null)
      setJeopardyConfig(null)
      setTuneConfig(null)
      setHenyoConfig(null)
    }
    dispatch(action)
  }
  const toQuick = () => {
    const team = state.classic.families[state.classic.champion].players
    setQuickNames([team[0], team[1] ?? ''])
  }
  const ai = Boolean(info?.ai)
  return (
    <div className="min-h-screen">
      <TopBar state={state} dispatch={act} status={status} info={info} game={game} customSounds={customSounds} historyStatus={historyStatus} />
      <main>
        {state.screen === 'menu' || setup ? (
          <Menu key={game?.id} game={game?.id} dispatch={act} quickNames={quickNames} code={code} replayConfig={dealConfig ?? millionaireConfig ?? jeopardyConfig ?? tuneConfig ?? henyoConfig} aiWords={Boolean(info?.aiWords)}
            cancel={setup && (() => { setQuickNames(null); setMillionaireConfig(null); setDealConfig(null); setJeopardyConfig(null); setTuneConfig(null); setHenyoConfig(null) })} />
        ) : state.screen === 'quick' ? <HostQuick state={state} dispatch={dispatch} code={code} ai={ai} />
          : state.screen === 'millionaire' ? <HostMillionaire state={state} dispatch={dispatch} onReplay={(cfg) => setMillionaireConfig(cfg ?? {})} />
            : state.screen === 'deal' ? <HostDeal state={state} dispatch={dispatch} onReplay={(cfg) => setDealConfig(cfg ?? {})} />
              : state.screen === 'jeopardy' ? <HostJeopardy state={state} buzzers={status.buzzers} dispatch={dispatch} onReplay={(cfg) => setJeopardyConfig(cfg ?? {})} />
                : state.screen === 'tune' ? <HostTune state={state} buzzers={status.buzzers} code={code} dispatch={dispatch} onReplay={(cfg) => setTuneConfig(cfg ?? {})} />
                  : state.screen === 'henyo' ? <HostHenyo state={state} dispatch={act} code={code} ai={Boolean(info?.aiWords)} onReplay={(cfg) => setHenyoConfig(cfg ?? {})} />
                  : state.screen === 'bingo' ? <HostBingo state={state} dispatch={dispatch} info={info} />
                  : <HostClassic buzzers={status.buzzers} state={state} dispatch={dispatch} code={code} ai={ai} onQuick={toQuick} />}
      </main>
    </div>
  )
}

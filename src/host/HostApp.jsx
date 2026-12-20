import { useCallback, useEffect, useRef, useState } from 'react'
import { SOUNDBOARD_CUES } from '../audio/sfx.js'
import { gameById, SITE } from '../games.js'
import { useGame, useHostCode, useHostSync } from '../sync/useHost.js'
import { BuzzerSetup } from './BuzzerSetup.jsx'
import { HostClassic } from './HostClassic.jsx'
import { HostDeal } from './HostDeal.jsx'
import { HostJeopardy } from './HostJeopardy.jsx'
import { HostMillionaire } from './HostMillionaire.jsx'
import { HostQuick } from './HostQuick.jsx'
import { Menu } from './Menu.jsx'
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

function TopBar({ state, dispatch, status, info, game, customSounds }) {
  const [leaving, setLeaving] = useState(false)
  const playing = state.screen !== 'menu'
  return (
    <header className="border-b-4 border-[#17100b] bg-night text-chalk" style={game && { background: game.bg, color: game.ink }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
        <span className="mr-3 font-sign text-2xl" style={{ color: game?.ink ?? '#ffd36b' }}>{game?.name ?? SITE}</span>
        <Btn look={status.boards ? 'plain' : 'main'} onClick={() => window.open('/board', 'kvk-board', 'popup,width=1280,height=720')}>Open TV board</Btn>
        <span className="mr-auto px-1" role="status">
          {!status.online ? 'Connecting...' : status.boards ? `${status.boards} TV board${status.boards > 1 ? 's' : ''} connected` : 'No TV board connected'}
          {info && !['millionaire', 'deal', 'jeopardy'].includes(game?.id) && <span className="hidden sm:inline">. AI judge {info.ai ? 'on' : 'off'}.</span>}
        </span>
        {info && (!game || game.id === 'classic' || game.id === 'jeopardy') && (
          <BuzzerSetup info={info} counts={status.buzzers} families={state.screen === 'jeopardy' ? state.jeopardy?.players : state.classic?.families} />
        )}
        {playing && <Btn disabled={!state.past.length} onClick={() => dispatch({ type: 'UNDO' })}>Undo</Btn>}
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
  const [customSounds, setCustomSounds] = useState(0)
  const [quickNames, setQuickNames] = useState(null)
  const [millionaireConfig, setMillionaireConfig] = useState(null)
  const [dealConfig, setDealConfig] = useState(null)
  const [jeopardyConfig, setJeopardyConfig] = useState(null)

  const setup = quickNames ? 'quick' : millionaireConfig ? 'millionaire' : dealConfig ? 'deal' : jeopardyConfig ? 'jeopardy' : null
  const game = gameById(setup ?? (state.screen === 'menu' ? state.lobby : state.screen))
  useEffect(() => { document.title = `${game?.name ?? SITE}: host` }, [game])
  useEffect(() => {
    fetch('/api/sounds').then((r) => (r.ok ? r.json() : null)).then((d) => setCustomSounds(Object.keys(d?.files ?? {}).length)).catch(() => {})
  }, [])
  useEffect(() => {
    if (!code) return
    fetch('/api/info', { headers: { 'x-host-code': code } }).then((r) => (r.ok ? r.json() : null)).then(setInfo).catch(() => {})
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
      <TopBar state={state} dispatch={act} status={status} info={info} game={game} customSounds={customSounds} />
      <main>
        {state.screen === 'menu' || setup ? (
          <Menu key={game?.id} game={game?.id} dispatch={act} quickNames={quickNames} replayConfig={dealConfig ?? millionaireConfig ?? jeopardyConfig}
            cancel={setup && (() => { setQuickNames(null); setMillionaireConfig(null); setDealConfig(null); setJeopardyConfig(null) })} />
        ) : state.screen === 'quick' ? <HostQuick state={state} dispatch={dispatch} code={code} ai={ai} />
          : state.screen === 'millionaire' ? <HostMillionaire state={state} dispatch={dispatch} onReplay={(cfg) => setMillionaireConfig(cfg ?? {})} />
            : state.screen === 'deal' ? <HostDeal state={state} dispatch={dispatch} onReplay={(cfg) => setDealConfig(cfg ?? {})} />
              : state.screen === 'jeopardy' ? <HostJeopardy state={state} buzzers={status.buzzers} dispatch={dispatch} onReplay={(cfg) => setJeopardyConfig(cfg ?? {})} />
                : <HostClassic buzzers={status.buzzers} state={state} dispatch={dispatch} code={code} ai={ai} onQuick={toQuick} />}
      </main>
    </div>
  )
}

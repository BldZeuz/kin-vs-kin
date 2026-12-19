import { useCallback, useEffect, useState } from 'react'
import { gameById, SITE } from '../games.js'
import { useGame, useHostCode, useHostSync } from '../sync/useHost.js'
import { BuzzerSetup } from './BuzzerSetup.jsx'
import { HostClassic } from './HostClassic.jsx'
import { HostDeal } from './HostDeal.jsx'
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

function TopBar({ state, dispatch, status, info, game }) {
  const [leaving, setLeaving] = useState(false)
  const playing = state.screen !== 'menu'
  return (
    <header className="border-b-4 border-[#17100b] bg-night text-chalk" style={game && { background: game.bg, color: game.ink }}>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5">
        <span className="mr-3 font-sign text-2xl" style={{ color: game?.ink ?? '#ffd36b' }}>{game?.name ?? SITE}</span>
        <Btn look={status.boards ? 'plain' : 'main'} onClick={() => window.open('/board', 'kvk-board', 'popup,width=1280,height=720')}>Open TV board</Btn>
        <span className="mr-auto px-1" role="status">
          {!status.online ? 'Connecting...' : status.boards ? `${status.boards} TV board${status.boards > 1 ? 's' : ''} connected` : 'No TV board connected'}
          {info && !['millionaire', 'deal'].includes(game?.id) && <span className="hidden sm:inline">. AI judge {info.ai ? 'on' : 'off'}.</span>}
        </span>
        {info && (!game || game.id === 'classic') && <BuzzerSetup info={info} counts={status.buzzers} families={state.classic?.families} />}
        {playing && <Btn disabled={!state.past.length} onClick={() => dispatch({ type: 'UNDO' })}>Undo</Btn>}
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
  const [quickNames, setQuickNames] = useState(null)
  const [millionaireConfig, setMillionaireConfig] = useState(null)
  const [dealConfig, setDealConfig] = useState(null)

  const setup = quickNames ? 'quick' : millionaireConfig ? 'millionaire' : dealConfig ? 'deal' : null
  const game = gameById(setup ?? (state.screen === 'menu' ? state.lobby : state.screen))
  useEffect(() => { document.title = `${game?.name ?? SITE}: host` }, [game])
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
      <TopBar state={state} dispatch={act} status={status} info={info} game={game} />
      <main>
        {state.screen === 'menu' || setup ? (
          <Menu key={game?.id} game={game?.id} dispatch={act} quickNames={quickNames} replayConfig={dealConfig ?? millionaireConfig}
            cancel={setup && (() => { setQuickNames(null); setMillionaireConfig(null); setDealConfig(null) })} />
        ) : state.screen === 'quick' ? <HostQuick state={state} dispatch={dispatch} code={code} ai={ai} />
          : state.screen === 'millionaire' ? <HostMillionaire state={state} dispatch={dispatch} onReplay={(cfg) => setMillionaireConfig(cfg ?? {})} />
            : state.screen === 'deal' ? <HostDeal state={state} dispatch={dispatch} onReplay={(cfg) => setDealConfig(cfg ?? {})} />
              : <HostClassic buzzers={status.buzzers} state={state} dispatch={dispatch} code={code} ai={ai} onQuick={toQuick} />}
      </main>
    </div>
  )
}

import { useState } from 'react'
import {
  boardFromPreset,
  buildBoard,
  CURRENCIES,
  DEAL_PRESETS,
  defaultSchedule,
  formatRung,
  MAX_CASES,
  MIN_CASES,
  shuffleCases,
} from '../game/deal.js'
import { newPlayer, PlayerList } from './PlayerList.jsx'
import { Btn, NumberField } from './ui.jsx'

const PLUM_FIRST = 4
const small = 'border-2 border-bark bg-white px-2 py-1 text-base font-bold'
const panel = 'min-w-0 border-4 border-bark bg-white p-5'
const fromPreset = (p) => ({ currency: p.currency, board: boardFromPreset(p), rigged: {} })
const defaults = () => ({
  contestants: [newPlayer(0, PLUM_FIRST)],
  ...fromPreset(DEAL_PRESETS.family),
  twoStepReveal: true,
  allowSwap: true,
})

function PrizeBoard({ cfg, patch }) {
  const { board, currency } = cfg
  const low = board[0].amount
  const high = board.at(-1).amount
  const rebuild = (next) => {
    const count = next.count ?? board.length
    const lo = next.low ?? low
    const hi = Math.max(lo, next.high ?? high)
    patch({ board: buildBoard({ low: lo, high: hi, count }), rigged: count === board.length ? cfg.rigged : {} })
  }
  const edit = (id, p) => patch({ board: board.map((r) => (r.id === id ? { ...r, ...p } : r)) })
  const same = (p) => p.currency === currency && JSON.stringify(boardFromPreset(p)) === JSON.stringify(board)
  const half = Math.floor(board.length / 2)
  const renderCol = (items, title) => (
    <div>
      <h3 className="mb-1.5 text-sm font-extrabold uppercase">{title}</h3>
      <ol className="space-y-1.5">
        {items.map((r) => (
          <li key={r.id} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2">
            <NumberField aria-label={`Prize ${r.id + 1} amount`} className="w-full text-right" value={r.amount} onCommit={(amount) => edit(r.id, { amount })} />
            <input
              aria-label={`Prize ${r.id + 1} label`}
              placeholder="Optional label"
              maxLength={22}
              className={`${small} min-w-0 font-medium placeholder:text-bark/50`}
              value={r.label}
              onChange={(e) => edit(r.id, { label: e.target.value })}
            />
          </li>
        ))}
      </ol>
    </div>
  )

  return (
    <section className={panel}>
      <h2 className="font-sign text-3xl">The briefcases</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.values(DEAL_PRESETS).map((p) => (
          <Btn key={p.id} look={same(p) ? 'yes' : 'plain'} aria-pressed={same(p)} onClick={() => patch(fromPreset(p))}>
            {p.name}
          </Btn>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="text-sm font-bold">Prizes in
          <select className={`${small} mt-1 w-full`} value={currency} onChange={(e) => patch({ currency: e.target.value })}>
            {CURRENCIES.map((c) => <option key={c.label} value={c.symbol}>{c.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">Lowest prize
          <NumberField className="mt-1 w-full" min={1} value={low} onCommit={(n) => rebuild({ low: n })} />
        </label>
        <label className="text-sm font-bold">Top prize
          <NumberField className="mt-1 w-full" min={1} value={high} onCommit={(n) => rebuild({ high: n })} />
        </label>
        <label className="text-sm font-bold">Cases, {MIN_CASES} to {MAX_CASES}
          <NumberField className="mt-1 w-full" min={MIN_CASES} max={MAX_CASES} value={board.length} onCommit={(n) => rebuild({ count: n })} />
        </label>
      </div>
      <p className="mt-4 text-lg">
        {board.length} briefcases, from <b>{formatRung(board[0], currency)}</b> to <b>{formatRung(board.at(-1), currency)}</b>.
      </p>
      <details className="mt-3 border-2 border-bark bg-chalk px-4 py-2">
        <summary className="text-lg font-bold">Change every prize &amp; add dares/labels</summary>
        <p className="my-2 text-sm">Type a custom label like &ldquo;Free Dinner&rdquo; or &ldquo;Wash Dishes&rdquo; and the TV shows that instead of the amount.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {renderCol(board.slice(0, half), 'Low side (left)')}
          {renderCol(board.slice(half), 'High side (right)')}
        </div>
      </details>
    </section>
  )
}

function SecretPlacement({ cfg, patch }) {
  const { board, currency, rigged } = cfg
  const pinnedCount = Object.keys(rigged).length
  const setPin = (caseNum, rawVal) => {
    const next = { ...rigged }
    if (rawVal === '') {
      delete next[caseNum]
    } else {
      const prizeId = Number(rawVal)
      for (const [k, v] of Object.entries(next)) {
        if (Number(v) === prizeId) delete next[k]
      }
      next[caseNum] = prizeId
    }
    patch({ rigged: next })
  }
  return (
    <details className="border-4 border-bark bg-white px-5 py-3">
      <summary className="text-xl font-bold">
        Secret case placement{pinnedCount > 0 && ` (${pinnedCount} pinned)`}
      </summary>
      <p className="my-2 text-sm">
        Leave blank to shuffle randomly. Pin a prize to a specific case number for family-night surprises.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
        {Array.from({ length: board.length }, (_, idx) => {
          const num = idx + 1
          return (
            <label key={num} className="flex items-center gap-1.5 text-sm font-bold">
              <span className="w-8 text-right">#{num}</span>
              <select
                className={`${small} min-w-0 flex-1 py-0.5 text-sm`}
                value={rigged[num] ?? ''}
                onChange={(e) => setPin(num, e.target.value)}
              >
                <option value="">Random</option>
                {board.map((p) => (
                  <option key={p.id} value={p.id}>{formatRung(p, currency)}</option>
                ))}
              </select>
            </label>
          )
        })}
      </div>
      {pinnedCount > 0 && (
        <Btn className="mt-3" onClick={() => patch({ rigged: {} })}>Clear all pins</Btn>
      )}
    </details>
  )
}

export function DealSetup({ dispatch, back, initialConfig }) {
  const [cfg, setCfg] = useState(() => (Array.isArray(initialConfig?.board) ? initialConfig : defaults()))
  const patch = (p) => setCfg((c) => ({ ...c, ...p }))

  const start = (e) => {
    e.preventDefault()
    dispatch({
      type: 'START_DEAL',
      contestants: cfg.contestants,
      currency: cfg.currency,
      board: cfg.board,
      cases: shuffleCases(cfg.board, cfg.rigged),
      schedule: defaultSchedule(cfg.board.length),
      twoStepReveal: cfg.twoStepReveal,
      allowSwap: cfg.allowSwap,
      config: cfg,
    })
  }

  return (
    <form onSubmit={start}>
      <h1 className="mb-6 font-sign text-5xl text-plum">Briefcase Negotiation</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
        <PlayerList title="Who’s playing?" list={cfg.contestants} shift={PLUM_FIRST} onChange={(contestants) => patch({ contestants })}>
          {cfg.contestants.length > 1 ? 'Players take turns one after another. Highest payout wins.' : 'Add more players to compete for the biggest payout.'}
        </PlayerList>
        <div className="space-y-6">
          <PrizeBoard cfg={cfg} patch={patch} />
          <section className={panel}>
            <h2 className="font-sign text-3xl">Rules</h2>
            <div className="mt-3 space-y-3">
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-plum"
                  checked={cfg.twoStepReveal}
                  onChange={(e) => patch({ twoStepReveal: e.target.checked })}
                />
                <span>
                  <b className="text-lg">Dramatic 2-step case open</b><br />
                  Click a case to spotlight it on TV first, then click Open to reveal what&rsquo;s inside.
                </span>
              </label>
              <label className="flex gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-plum"
                  checked={cfg.allowSwap}
                  onChange={(e) => patch({ allowSwap: e.target.checked })}
                />
                <span>
                  <b className="text-lg">Allow final case swap</b><br />
                  When two briefcases remain, let the player keep theirs or trade for the last one on stage.
                </span>
              </label>
            </div>
          </section>
          <SecretPlacement cfg={cfg} patch={patch} />
        </div>
      </div>
      <div className="mt-8 flex gap-3">
        <Btn look="main" big type="submit">Start negotiating</Btn>
        <Btn big onClick={back}>Back</Btn>
      </div>
    </form>
  )
}

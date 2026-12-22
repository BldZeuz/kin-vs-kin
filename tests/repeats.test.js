// @vitest-environment node
import { generateKeyPairSync } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHistoryStore, HISTORY_GAMES } from '../server/historyStore.js'
import { cleanYoutubeTitle, createSongLibrary, parseYoutubeLink } from '../server/songs.js'
import { JeopardyBoard } from '../src/board/JeopardyBoard.jsx'
import { drawJeopardyBoard } from '../src/data/jeopardyQuestions.js'
import { BUILT_IN_SONGS, drawTuneDeck, freshSongs, songKey, TUNE_HISTORY, TUNE_MODES } from '../src/data/tuneSongs.js'
import { shuffleCases } from '../src/game/deal.js'
import { initialState, reduce } from '../src/game/engine.js'
import { getUsed, HISTORY_KEYS, markUsedIds, resetGameHistory, setHistoryHostCode, syncHistoryFromServer } from '../src/host/history.js'
import { deleteSavedSong, extractYoutubeLinks, forgetMissing, loadSavedSongs, readLocalSaved, readMissing, restoreMissing, saveSong } from '../src/host/savedSongs.js'
import { publicState } from '../src/sync/publicState.js'

const run = (s, ...as) => as.reduce((x, a) => reduce(x, { now: 0, ...a }), s)

describe('crashes', () => {
  it('ignores -1 / +1 in the briefcase game when the count is at its limit', () => {
    const board = Array.from({ length: 12 }, (_, id) => ({ id, amount: id * 10, label: '' }))
    let s = run(initialState(), { type: 'START_DEAL', player: { name: 'A' }, board, cases: shuffleCases(board) }, { type: 'D_PICK_OWN', num: 1 })
    for (let i = 0; i < 15; i++) s = run(s, { type: 'D_ADJUST_TO_OPEN', delta: -1 })
    expect(s.deal.toOpen).toBe(0)
    for (let i = 0; i < 15; i++) s = run(s, { type: 'D_ADJUST_TO_OPEN', delta: 1 })
    expect(s.deal.toOpen).toBe(10)
  })

  it('draws the Double Block title screen on the TV', () => {
    const drawn = drawJeopardyBoard({ rounds: 2, cols: 5, rows: 5, baseValue: 200, ddCounts: [1, 2] })
    const s = run(initialState(), { type: 'START_JEOPARDY', players: [{ name: 'A' }, { name: 'B' }], boards: drawn.boards, finalClue: drawn.finalClue, currency: '₱' }, { type: 'J_ADVANCE_STAGE', target: 'next_round' })
    expect(s.jeopardy.phase).toBe('round_intro')
    const html = renderToStaticMarkup(createElement(JeopardyBoard, { view: publicState(s, 0).jeopardy, at: 0 }))
    expect(html).toMatch(/Double Block!/)
  })
})

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
const credentials = { projectId: 'p', clientEmail: 'x@y.z', privateKey }
const saved = (id) => ({ id, kind: 'external', title: `Song ${id}` })

function fakeCloud() {
  const cloud = { docs: {}, down: false, noDatabase: false }
  const reply = (status, body) => ({ ok: status < 400, status, json: async () => body })
  cloud.fetchImpl = async (url, o = {}) => {
    if (url.includes('oauth2')) return reply(200, { access_token: 't' })
    if (cloud.down) return reply(503, {})
    if (cloud.noDatabase) return reply(404, { error: { message: 'The database (default) does not exist for project p' } })
    const doc = url.includes('/songs') ? 'songs' : 'history'
    if (o.method === 'PATCH') { cloud.docs[doc] = JSON.parse(o.body); return reply(200, {}) }
    return cloud.docs[doc] ? reply(200, cloud.docs[doc]) : reply(404, { error: { message: 'Document not found' } })
  }
  cloud.start = () => createHistoryStore({ credentials, fetchImpl: cloud.fetchImpl })
  return cloud
}

describe('cloud save after a server restart', () => {
  it('keeps the songs and every game’s history that were already saved', async () => {
    const cloud = fakeCloud()
    const first = cloud.start()
    await first.saveSong(saved('a'))
    await first.saveSong(saved('b'))
    await first.update('classic', ['m1'])
    await first.update('climb', ['c1'])

    await cloud.start().saveSong(saved('c'))
    expect((await cloud.start().loadSongs()).songs.map((s) => s.id)).toEqual(['c', 'b', 'a'])
    await cloud.start().deleteSong('b')
    expect((await cloud.start().loadSongs()).songs.map((s) => s.id)).toEqual(['c', 'a'])

    await cloud.start().update('quick', ['q1'])
    await cloud.start().reset('climb')
    expect((await cloud.start().load()).history).toMatchObject({ classic: ['m1'], quick: ['q1'], climb: [] })
  })

  it('never overwrites the cloud when it could not be read, and catches up later', async () => {
    const cloud = fakeCloud()
    await cloud.start().saveSong(saved('a'))
    await cloud.start().update('classic', ['m1'])
    const store = cloud.start()
    cloud.down = true
    expect((await store.saveSong(saved('b'))).cloud).toBe(false)
    expect((await store.update('classic', ['m2'])).cloud).toBe(false)
    cloud.down = false
    expect((await store.saveSong(saved('c'))).cloud).toBe(true)
    expect((await cloud.start().loadSongs()).songs.map((s) => s.id).sort()).toEqual(['a', 'b', 'c'])
    await store.update('classic', ['m3'])
    expect((await cloud.start().load()).history.classic).toEqual(['m1', 'm2', 'm3'])
  })

  it('handles saves that arrive together and reports a missing database', async () => {
    const cloud = fakeCloud()
    await cloud.start().saveSong(saved('a'))
    const store = cloud.start()
    await Promise.all([store.loadSongs(), store.saveSong(saved('b')), store.loadSongs(), store.saveSong(saved('c'))])
    expect((await cloud.start().loadSongs()).songs).toHaveLength(3)
    cloud.noDatabase = true
    expect(await cloud.start().load()).toMatchObject({ cloud: false, error: 'no-database' })
  })
})

// A browser with its own storage talking to one server store.
function browser() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) }
}
function wire(store) {
  vi.stubGlobal('fetch', async (url, o = {}) => {
    const body = o.body ? JSON.parse(o.body) : null
    let out
    if (url === '/api/history/reset') out = await store().reset(body.game)
    else if (url === '/api/history') out = !body ? await store().load() : body.merge ? await store().mergeAll(body.merge) : await store().update(body.game, body.ids, { replace: body.replace })
    else if (o.method === 'DELETE') out = await store().deleteSong(url.split('/').pop())
    else if (url === '/api/saved-songs') out = body ? await store().saveSong(body) : await store().loadSongs()
    return { ok: true, status: 200, json: async () => out }
  })
}
const settle = () => new Promise((r) => setTimeout(r, 20))

describe('history in the browser', () => {
  beforeEach(() => { vi.unstubAllGlobals(); vi.stubGlobal('localStorage', browser()); setHistoryHostCode('CODE') })

  it('knows the same games as the server', () => {
    expect([...HISTORY_KEYS].sort()).toEqual([...HISTORY_GAMES].sort())
  })

  it('keeps this browser’s list when a server without Firebase restarts', async () => {
    let store = createHistoryStore()
    wire(() => store)
    markUsedIds('classic', ['m1', 'm2'])
    await settle()
    store = createHistoryStore()
    markUsedIds('classic', ['m3'])
    await settle()
    expect(getUsed('classic')).toEqual(['m1', 'm2', 'm3'])
  })

  it('does not bring back history that another device reset', async () => {
    const store = fakeCloud().start()
    wire(() => store)
    const laptop = browser()
    const tablet = browser()
    vi.stubGlobal('localStorage', laptop)
    markUsedIds('classic', ['m1'])
    await settle()
    vi.stubGlobal('localStorage', tablet)
    await syncHistoryFromServer('CODE')
    expect(getUsed('classic')).toEqual(['m1'])
    await resetGameHistory('classic')
    vi.stubGlobal('localStorage', laptop)
    await syncHistoryFromServer('CODE')
    expect(getUsed('classic')).toEqual([])
  })

  it('sends up what was played while the cloud was down', async () => {
    const cloud = fakeCloud()
    const store = cloud.start()
    wire(() => store)
    cloud.down = true
    markUsedIds('quick', ['q1'])
    await settle()
    cloud.down = false
    await syncHistoryFromServer('CODE')
    expect((await cloud.start().load()).history.quick).toEqual(['q1'])
  })

  it('keeps saved songs when a server without Firebase restarts', async () => {
    let store = createHistoryStore()
    wire(() => store)
    await saveSong('CODE', saved('a'))
    await saveSong('CODE', saved('b'))
    store = createHistoryStore()
    await saveSong('CODE', saved('c'))
    expect((await loadSavedSongs('CODE')).songs.map((s) => s.id).sort()).toEqual(['a', 'b', 'c'])
    expect(readLocalSaved()).toHaveLength(3)
  })
})

describe('songs that go missing from the cloud', () => {
  let cloud
  let store
  beforeEach(async () => {
    vi.unstubAllGlobals()
    vi.stubGlobal('localStorage', browser())
    cloud = fakeCloud()
    store = cloud.start()
    wire(() => store)
    for (const id of ['a', 'b', 'c']) await saveSong('CODE', saved(id))
    await loadSavedSongs('CODE')
  })
  const ids = (list) => list.map((s) => s.id).sort()

  it('are set aside when the cloud list was erased, and can be put back', async () => {
    cloud.docs = {}
    store = cloud.start()
    expect((await loadSavedSongs('CODE')).songs).toEqual([])
    expect(ids(readMissing())).toEqual(['a', 'b', 'c'])
    await loadSavedSongs('CODE') // opening setup again must not lose them
    expect(readMissing()).toHaveLength(3)
    expect(ids(await restoreMissing('CODE'))).toEqual(['a', 'b', 'c'])
    expect(readMissing()).toEqual([])
    expect(ids((await cloud.start().loadSongs()).songs)).toEqual(['a', 'b', 'c'])
  })

  it('leave no trace when this device removed them, and can be dismissed', async () => {
    await deleteSavedSong('CODE', 'a')
    await loadSavedSongs('CODE')
    expect(readMissing()).toEqual([])
    await store.deleteSong('b') // another device
    await loadSavedSongs('CODE')
    expect(ids(readMissing())).toEqual(['b'])
    forgetMissing()
    expect(ids((await loadSavedSongs('CODE')).songs)).toEqual(['c'])
    expect(readMissing()).toEqual([])
  })
})

describe('songs do not repeat within a mini-game', () => {
  const mine = [1, 2, 3].map((i) => ({ id: `yt-${i}`, kind: 'youtube', title: `Mine ${i}`, artist: 'Me' }))

  it('has a separate list for each mini-game', () => {
    expect(new Set(TUNE_MODES.map((m) => TUNE_HISTORY[m.id])).size).toBe(5)
    expect(TUNE_MODES.every((m) => HISTORY_KEYS.includes(TUNE_HISTORY[m.id]))).toBe(true)
  })

  it('remembers added songs too, and knows the same song from two sources', () => {
    const usedIds = [songKey(mine[0])]
    const deck = drawTuneDeck({ customSongs: mine, pool: [], count: 8, usedIds })
    expect(deck.map((s) => s.id).sort()).toEqual(['yt-2', 'yt-3'])
    const twice = [{ ...mine[0] }, { ...mine[0], id: 'itunes-9', kind: 'file', title: 'MINE 1!' }]
    expect(drawTuneDeck({ customSongs: twice, pool: [], count: 8 })).toHaveLength(1)
    expect(songKey({ title: '사랑', artist: 'A' })).not.toBe(songKey({ title: '바람', artist: 'A' }))
  })

  it('plays every song once before any repeat, and repeats only when allowed', () => {
    const usedIds = []
    const seen = []
    for (let i = 0; i < 6; i++) {
      const deck = drawTuneDeck({ mode: 'classic', count: 4, usedIds })
      deck.forEach((s) => { seen.push(s.id); usedIds.push(songKey(s)) })
    }
    expect(seen).toHaveLength(BUILT_IN_SONGS.length)
    expect(new Set(seen).size).toBe(BUILT_IN_SONGS.length)
    expect(freshSongs(BUILT_IN_SONGS, 'classic', usedIds)).toHaveLength(0)
    const again = drawTuneDeck({ mode: 'classic', count: 3, usedIds, allowRepeats: true })
    expect(again.map((s) => s.id).sort()).toEqual(seen.slice(0, 3).sort())
  })

  it('swaps in fresh upcoming songs when the mini-game changes mid-game', () => {
    const s = run(initialState(), { type: 'START_TUNE', players: [{}, {}], songs: BUILT_IN_SONGS.slice(0, 4) })
    const next = BUILT_IN_SONGS.slice(10, 14)
    const atIntro = run(s, { type: 'T_SET_MODE', mode: 'lyrics', songs: next })
    expect(atIntro.tune.songs.map((x) => x.id)).toEqual(next.map((x) => x.id))
    const mid = run(s, { type: 'T_START_ROUND' }, { type: 'T_SET_MODE', mode: 'lyrics', songs: next.slice(1) })
    expect(mid.tune.songs.map((x) => x.id)).toEqual(['s01', ...next.slice(1).map((x) => x.id)])
    expect(run(s, { type: 'T_SET_MODE', mode: 'lyrics', songs: [] }).tune).toMatchObject({ mode: 'classic' })
  })
})

describe('adding YouTube songs', () => {
  it('finds every link in pasted text', () => {
    const text = 'try https://youtu.be/dQw4w9WgXcQ?t=42 and\nhttps://www.youtube.com/watch?v=jNQXAC9IVRw&list=PLabc, youtube.com/playlist?list=PLxyz_123456 https://youtu.be/dQw4w9WgXcQ?t=42'
    expect(extractYoutubeLinks(text)).toHaveLength(3)
    expect(extractYoutubeLinks('no links')).toEqual([])
  })

  it('reads videos, start times and playlists', () => {
    expect(parseYoutubeLink('https://youtu.be/dQw4w9WgXcQ?t=1m5s')).toEqual({ videoId: 'dQw4w9WgXcQ', startSec: 65 })
    expect(parseYoutubeLink('m.youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toEqual({ videoId: 'dQw4w9WgXcQ', startSec: 42 })
    expect(parseYoutubeLink('https://youtube.com/playlist?list=PLxyz_123456')).toEqual({ playlistId: 'PLxyz_123456' })
    expect(parseYoutubeLink('https://evil.example/watch?v=dQw4w9WgXcQ')).toBe(null)
  })

  it('works out the song and the singer from messy video titles', () => {
    const t = (title, channel = 'Some Channel') => Object.values(cleanYoutubeTitle(title, channel)).join(' / ')
    expect(t('Eraserheads - With A Smile (Official Music Video) [HD]')).toBe('With A Smile / Eraserheads')
    expect(t('Becky G - POR EL CONTRARIO (Performance Video) ft. Ángela Aguilar')).toBe('POR EL CONTRARIO / Becky G')
    expect(t('With a Smile', 'Eraserheads - Topic')).toBe('With a Smile / Eraserheads')
    expect(t('With A Smile - Eraserheads | Official Lyric Video', 'Eraserheads')).toBe('With A Smile / Eraserheads')
    expect(t('BELLAKEO (Video Oficial) - Peso Pluma, Anitta', 'Peso Pluma')).toBe('BELLAKEO / Peso Pluma, Anitta')
    expect(t("BTS (방탄소년단) 'Dynamite' Official MV", 'HYBE LABELS')).toBe('Dynamite / BTS (방탄소년단)')
    expect(t('Jung Kook, USHER ‘Standing Next to You - USHER Remix’ Official Performance Video')).toBe('Standing Next to You / Jung Kook, USHER')
    expect(t("Don't Stop 'Til You Get Enough", 'Michael Jackson')).toBe("Don't Stop 'Til You Get Enough / Michael Jackson")
    expect(t('Hello', 'AdeleVEVO')).toBe('Hello / Adele')
    expect(t('Call Me (Maybe) - Band')).toBe('Band / Call Me (Maybe)')
  })

  it('lists playlist songs and flags videos that cannot be played', async () => {
    const entry = (id, title) => `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><author><name>Chan</name></author></entry>`
    const lib = createSongLibrary(null, {
      fetchImpl: async (url) => url.includes('/feeds/')
        ? { ok: true, status: 200, text: async () => `<feed><title>List</title>${entry('dQw4w9WgXcQ', 'A &amp; B - Song &#39;One&#39;')}${entry('jNQXAC9IVRw', 'X - Two')}</feed>` }
        : { ok: false, status: 401, json: async () => ({}) },
    })
    expect((await lib.lookupYoutube('https://youtube.com/playlist?list=PLxyz_123456')).videos).toEqual([
      { youtubeId: 'dQw4w9WgXcQ', title: "Song 'One'", artist: 'A & B', startSec: 0 },
      { youtubeId: 'jNQXAC9IVRw', title: 'Two', artist: 'X', startSec: 0 },
    ])
    expect(await lib.lookupYoutube('https://youtu.be/dQw4w9WgXcQ')).toMatchObject({ error: 'unavailable' })
  })
})

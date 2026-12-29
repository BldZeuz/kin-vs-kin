import { describe, expect, it } from 'vitest'
import { GAMES } from '../src/games.js'
import { easeFlight, flight, lens, still } from '../src/world/camera.js'
import { PORTALS } from '../src/world/portals.js'

const SCREENS = [[1920, 1080], [1366, 768], [2560, 1080], [1024, 768], [768, 1024], [375, 812], [320, 568], [812, 375]]

describe('the scroll world', () => {
  it('has a way through every game', () => {
    expect(Object.keys(PORTALS)).toEqual(['street', ...GAMES.map((g) => g.id)])
  })
  it('never cuts: each flight ends exactly where the next scene rests', () => {
    for (const [w, h] of SCREENS) {
      const l = lens(w, h)
      for (const portal of Object.values(PORTALS)) {
        const start = flight(l, portal, 0)
        const end = flight(l, portal, 1)
        for (const k of ['scale', 'x', 'y']) {
          expect(start.back[k]).toBeCloseTo(still(l)[k], 6)
          expect(start.front[k]).toBeCloseTo(still(l)[k], 6)
          expect(end.next[k]).toBeCloseTo(still(l)[k], 6)
        }
        // By then the portal is wider and taller than the screen.
        const { next, window: win } = end
        expect(win.left * next.scale + next.x).toBeLessThanOrEqual(0)
        expect(win.top * next.scale + next.y).toBeLessThanOrEqual(0)
        expect(win.right * next.scale + next.x).toBeGreaterThanOrEqual(w)
        expect(win.bottom * next.scale + next.y).toBeGreaterThanOrEqual(h)
      }
    }
  })
  it('stands still for reading, then flies smoothly', () => {
    expect([0, 0.2, 0.3, 1].map(easeFlight)).toEqual([0, 0, 0, 1])
    for (let f = 0.31; f < 1; f += 0.01) expect(easeFlight(f)).toBeGreaterThan(easeFlight(f - 0.01))
  })
})

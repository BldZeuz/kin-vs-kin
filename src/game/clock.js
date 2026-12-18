// Shared countdown clock helpers used by all game reducers.
export const newClock = (total, now) => ({ total, left: total, since: now })
export const clockLeft = (c, now) => (!c ? 0 : c.since === null ? c.left : Math.max(0, c.left - (now - c.since)))
export const stop = (c, now) => c && { ...c, left: clockLeft(c, now), since: null }
export const go = (c, now) => c && (c.since === null ? { ...c, since: now } : c)

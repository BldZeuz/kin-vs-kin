// The maths of the flight. Every scene is drawn on a 1600x900 stage and has a
// `portal`: a rectangle that shows the next scene. The camera flies into it until
// the next scene fills the screen, so there is never a cut.
const REST = 0.3 // part of each section where the camera stands still for reading

export const easeFlight = (f) => {
  const k = Math.min(1, Math.max(0, (f - REST) / (1 - REST)))
  return k * k * (3 - 2 * k)
}

// How much of the stage fits on this screen, and where the camera rests. Wide
// screens keep room for the words on the left; phones keep it below.
export function lens(width, height) {
  const tall = width < height
  const unit = tall ? width / 860 : Math.max(width / 1600, height / 900)
  const w = width / unit
  const h = height / unit
  return { width, height, unit, w, h, rest: tall ? { x: 800, y: 450 + h * 0.19 } : { x: 800 - w * 0.13, y: 450 } }
}

const place = (l, zoom, x, y) => ({ scale: l.unit * zoom, x: l.width / 2 - x * l.unit * zoom, y: l.height / 2 - y * l.unit * zoom })

// Where everything sits at moment `t` (0 to 1) of the flight through a portal.
export function flight(l, portal, t) {
  const px = portal.x + portal.w / 2
  const py = portal.y + portal.h / 2
  const full = Math.max(l.w / portal.w, l.h / portal.h) * 1.03
  // The one point that stays put on screen while zooming.
  const fx = (px - l.rest.x / full) / (1 - 1 / full)
  const fy = (py - l.rest.y / full) / (1 - 1 / full)
  const at = (zoom) => place(l, zoom, fx + (l.rest.x - fx) / zoom, fy + (l.rest.y - fy) / zoom)
  const zoom = full ** t
  const back = at(zoom)
  const scale = back.scale / full
  return {
    back,
    // Things close to the camera rush past sooner.
    front: at(zoom ** 1.35),
    next: { scale, x: back.x + px * back.scale - l.rest.x * scale, y: back.y + py * back.scale - l.rest.y * scale },
    // The portal's edges, measured in the next scene.
    window: { left: l.rest.x - (portal.w * full) / 2, top: l.rest.y - (portal.h * full) / 2, right: l.rest.x + (portal.w * full) / 2, bottom: l.rest.y + (portal.h * full) / 2 },
  }
}

export const still = (l) => place(l, 1, l.rest.x, l.rest.y)

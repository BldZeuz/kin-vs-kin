import { animate, stagger } from 'animejs'
import { useEnter } from './motion.js'

const MOVES = {
  still: () => null,
  // A tile opening up into a full card.
  zoom: (el) => animate(el, { scale: [0.25, 1], opacity: [0, 1], duration: 460, ease: 'outBack(1.15)' }),
  slide: (el) => animate(el, { x: [260, 0], opacity: [0, 1], duration: 480, ease: 'outExpo' }),
  // A ball rolling in and settling.
  roll: (el) => animate(el, { x: [-520, 0], rotate: [-400, 0], duration: 720, ease: 'outBack(1.1)' }),
  // The pieces inside arrive one after another.
  deal: (el) => animate(el.children, { y: [-60, 0], scale: [0.5, 1], opacity: [0, 1], duration: 380, delay: stagger(24), ease: 'outBack(1.5)' }),
  answers: (el) => animate(el.children, { x: (_, i) => [i % 2 ? 160 : -160, 0], opacity: [0, 1], duration: 420, delay: stagger(110, { start: 260 }), ease: 'outExpo' }),
}

export function Enter({ move, children, ...props }) {
  const ref = useEnter(MOVES[move])
  return <div ref={ref} {...props}>{children}</div>
}

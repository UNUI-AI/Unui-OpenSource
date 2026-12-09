import { OVIA_DURATION_MS, OVIA_EASE_VARS, shouldReduceMotion } from '../../design/motion'

export function pulseSnap(node: HTMLElement | null): void {
  if (!node?.animate || shouldReduceMotion()) return
  node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }], {
    duration: OVIA_DURATION_MS.micro,
    easing: OVIA_EASE_VARS['--ovia-ease-out'],
  })
}

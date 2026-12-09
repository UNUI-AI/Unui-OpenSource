// Pointer-local adaptation of React Bits SpotlightCard (see adjacent license).
// https://reactbits.dev/components/spotlight-card
import type { PointerEvent } from 'react'
import styles from './spotlight.module.css'

export const spotlightClass = styles.card

export function moveSpotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return
  const card = event.currentTarget
  const bounds = card.getBoundingClientRect()
  card.style.setProperty('--spot-x', (event.clientX - bounds.left) + 'px')
  card.style.setProperty('--spot-y', (event.clientY - bounds.top) + 'px')
}

import { createSubscriptions } from '../common/subscriptions'
import React from 'react'

type Listener = () => void

let active = false
const subscriptions = createSubscriptions()

const emit = subscriptions.notify

export function setJourneyTourActive(nextActive: boolean): void {
  if (active === nextActive) return
  active = nextActive
  emit()
}

export function getJourneyTourActive(): boolean {
  return active
}

export const subscribeJourneyTourActive = subscriptions.subscribe

export function useJourneyTourActive(): boolean {
  return React.useSyncExternalStore(
    subscribeJourneyTourActive,
    getJourneyTourActive,
    getJourneyTourActive,
  )
}

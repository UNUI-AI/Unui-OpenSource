import React from 'react'
import { getDesktopBridge } from '../../desktop/bridge'
import type { ClientResourceState } from '../../../electron/shared/contracts/clientResources'

let lastRefresh = 0

/** The main process owns persistence, downloads and cross-window invalidation. */
export function useClientResources({ revalidate = false } = {}) {
  const api = getDesktopBridge()?.clientResources
  const [state, setState] = React.useState<ClientResourceState | null>(null)
  const [error, setError] = React.useState('')
  React.useEffect(() => {
    if (!api) return
    let seq = 0
    const read = async () => {
      const ticket = ++seq
      try {
        const result = await api.list()
        if (ticket === seq) {
          setState(result)
          setError('')
        }
      } catch (cause) {
        if (ticket === seq) setError(String(cause))
      }
    }
    const off = api.onChanged(read)
    void read()
    return () => {
      ++seq
      off()
    }
  }, [api])
  React.useEffect(() => {
    if (!api || !revalidate) return
    let active = true
    const refresh = () => {
      // The main process coalesces requests and broadcasts the updated snapshot.
      if (Date.now() - lastRefresh < 60_000) return
      lastRefresh = Date.now()
      void api.refresh().then(result => { if (result.offline) lastRefresh = 0 }).catch(cause => { lastRefresh = 0; if (active) setError(String(cause)) })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [api, revalidate])
  return { api, state, error }
}

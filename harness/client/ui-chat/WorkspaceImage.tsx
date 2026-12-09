import { useEffect, useState, type ReactNode } from 'react'
import { transport } from '../desktop-transport'

// Use the authenticated desktop file route. Its redirect pins the bytes to a file version.
async function readImage(path: string, signal: AbortSignal): Promise<Blob> {
  const route = '/api/file?' + new URLSearchParams({ path })
  let response = await transport.fetch(route, { signal })
  if (response.status === 302) {
    const location = response.headers.get('location')
    if (!location?.startsWith('?')) throw new Error('Invalid file version')
    const version = new URLSearchParams(location).get('v')
    if (!version) throw new Error('Missing file version')
    response = await transport.fetch('/api/file?' + new URLSearchParams({ path, v: version }), { signal })
  }
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Image unavailable')
  return response.blob()
}

export function WorkspaceImage({ path, fallback, children }: {
  path: string
  fallback: ReactNode
  children: (src: string) => ReactNode
}) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined
    void readImage(path, controller.signal).then(blob => {
      if (!controller.signal.aborted) {
        url = URL.createObjectURL(blob)
        setSrc(url)
      }
    }).catch(() => { /* Retain the original file link if preview is unavailable. */ })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])
  return src ? children(src) : fallback
}

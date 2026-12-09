import { createHash } from 'node:crypto'
import path from 'node:path'
import { hardenedFetch } from '../hardenedFetch'
import { getSettingsRoot } from '../settings/settingsRoot'
import { LOCAL_ARTIFACT_CONTENT_SECURITY_POLICY } from '../shared/localArtifactPolicy'
import { localImage } from '../localImageStore'
import { isLibraryCover, isPublishedCover } from './mediaRegistry'

export async function galleryCover(request: Request) {
  const target = new URL(request.url)
  const url = target.searchParams.get('url')
  if (request.method !== 'GET' || !url?.startsWith('https://')) return new Response(null, { status: 404 })
  if (target.hostname === 'library-cover') {
    if (!isLibraryCover(url)) {
      const { listUserPrompts } = await import('../promptLibrary/userPromptStore')
      if (!listUserPrompts().some(prompt => prompt.mediaUrl?.split('#')[0] === url)) return new Response(null, { status: 404 })
    }
  } else if (!isPublishedCover(url)) return new Response(null, { status: 404 })
  const file = path.join(getSettingsRoot(), 'gallery-covers', createHash('sha256').update(url).digest('hex'))
  try {
    const image = await localImage(file, async () => {
      const result = await hardenedFetch(url, { maxBytes: 32 << 20, timeoutMs: 30000, allowContentTypes: ['image/'], textEntersModelContext: true })
      if (result.status < 200 || result.status >= 300 || result.truncated) throw Error('cover_unavailable')
      return { bytes: result.bytes, mime: result.contentType.split(';')[0].trim() }
    }, 7 * 86400000)
    return new Response(new Uint8Array(image.bytes), { headers: { 'Content-Type': image.mime, 'Content-Security-Policy': LOCAL_ARTIFACT_CONTENT_SECURITY_POLICY, 'Cross-Origin-Resource-Policy': 'cross-origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch { return new Response(null, { status: 502 }) }
}

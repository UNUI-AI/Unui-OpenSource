import { randomUUID } from 'node:crypto'
type Bundle = { type: string; bytes: Uint8Array<ArrayBuffer> }
let active: { token: string; read: (path: string) => Promise<Bundle> } | undefined
export function allowCodingAssets(read: (path: string) => Promise<Bundle>) {
  active = { token: randomUUID(), read }
  return 'ovia-local://coding-assets/' + active.token + '/'
}
export function clearCodingAssets() {
  active = undefined
}
export async function codingAsset(request: Request) {
  const url = new URL(request.url)
  const prefix = '/' + active?.token + '/'
  if (
    request.method === 'GET' &&
    active &&
    url.pathname.startsWith(prefix + 'plugins/') &&
    url.pathname.includes('/assets/')
  ) {
    try {
      const { type, bytes } = await active.read(url.pathname.slice(prefix.length))
      if (/^(image|audio|video|font)\//i.test(type))
        return new Response(bytes, {
          headers: {
            'Content-Type': type,
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "sandbox; default-src 'none'",
            'Cross-Origin-Resource-Policy': 'cross-origin',
            'Access-Control-Allow-Origin': '*',
          },
        })
    } catch {
      /* An expired workspace has no resources. */
    }
  }
  return new Response(null, { status: 404 })
}

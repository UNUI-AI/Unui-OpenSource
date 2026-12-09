// Gateway calls stay in Ovia. Abort and iterator return release the host cursor.
const host = window.oviaPluginHost
async function send(path: string | URL, init: RequestInit = {}) {
  const id = crypto.randomUUID()
  const signal = init.signal
  const cancel = () => {
    void host.call('cancel', id).catch(() => {})
  }
  signal?.throwIfAborted()
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const body =
      init.body && typeof init.body !== 'string' ? await new Response(init.body).arrayBuffer() : init.body
    signal?.throwIfAborted()
    const result = await host.call('fetch', {
      id,
      path: String(path),
      method: init.method,
      headers: Array.from(new Headers(init.headers)),
      body,
    })
    return new Response([204, 205, 304].includes(result.status) ? null : result.bytes, {
      status: result.status,
      headers: result.headers,
    })
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}
async function* openStream(
  endpoint: string,
  payload: unknown,
  signal: AbortSignal,
  uplink?: AsyncIterable<unknown>,
) {
  signal.throwIfAborted()
  const id = await host.call('open', { endpoint, payload, uplink: !!uplink })
  const cancel = () => {
    void host.call('cancel', id).catch(() => {})
  }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    signal.throwIfAborted()
    if (uplink)
      void (async () => {
        for await (const value of uplink) {
          signal.throwIfAborted()
          await host.call('push', { id, value })
        }
        await host.call('end', { id })
      })().catch(cancel)
    while (!signal.aborted) {
      const result = await host.call('next', { id })
      if (result.done) return
      yield result.value
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    cancel()
  }
}
export const transport = {
  ownsHost: true,
  fetch: send,
  openStream,
  loadBundle: host.loadBundle,
  resolveAsset: (path: string) => window.oviaAssetBase + path.replace(/^\//, ''),
}
window.__DSH_TRANSPORT__ = transport
window.__DSH_FILE_UPLOAD__ = { fetch: send }

// Desktop plugins may request an auxiliary route directly (for example Open With).
const externalFetch = globalThis.fetch.bind(globalThis)
globalThis.fetch = (input, init) => {
  if (typeof input === 'string' && !/^[a-z][a-z\d+.-]*:/i.test(input) && !input.startsWith('//')) {
    return send(input, init)
  }
  return externalFetch(input, init)
}

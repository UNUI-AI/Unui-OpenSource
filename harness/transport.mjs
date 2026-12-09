import { randomUUID } from 'node:crypto'
import { PassThrough } from 'node:stream'

const base = 'http://ovia.invalid/'
function route(path) {
  const url = new URL(path, base)
  if (url.origin !== new URL(base).origin) throw new Error('Invalid workbench resource')
  return url
}
export function desktopTransport(ctx) {
  const peer = ctx.connection.browserPeer
  const rpc = ctx.connection.createSharedFetchHandler('/api')
  const streams = new Map()
  const requests = new Map()
  let generation = 0
  async function cancel(id) {
    const item = streams.get(id)
    if (item) {
      streams.delete(id)
      item.abort.abort()
      item.input?.destroy()
      await item.values.return?.()
    }
    requests.get(id)?.abort()
  }
  ctx.on('dispose', () => {
    for (const id of streams.keys()) void cancel(id).catch(() => {})
    for (const abort of requests.values()) abort.abort()
  })
  return {
    boot: () => ctx.webServer.collectIndexInjections(peer),
    async dispatch({ method, data }) {
      if (method === 'disconnect') {
        generation++
        for (const abort of requests.values()) abort.abort()
        await Promise.allSettled([...streams.keys()].map(cancel))
        ctx.get('cordisInspect')?.syncClientManifest([])
        return
      }
      if (method === 'bundle') {
        const url = route(data)
        if (!url.pathname.startsWith('/plugins/')) throw new Error('Unknown plugin module')
        const res = await ctx.clientModules.fetchBundle(new Request(url))
        if (!res.ok) throw new Error('Plugin resource unavailable: ' + url.pathname)
        return { type: res.headers.get('content-type'), bytes: new Uint8Array(await res.arrayBuffer()) }
      }
      if (method === 'fetch') {
        const url = route(data.path)
        const abort = new AbortController()
        requests.set(data.id, abort)
        try {
          const request = new Request(url, {
            method: data.method,
            headers: data.headers,
            body: data.body,
            signal: abort.signal,
          })
          const response = url.pathname.startsWith('/api/')
            ? await rpc.fetch(request, peer)
            : await ctx.webServer.readResource(request, peer, ctx.connection)
          return {
            status: response.status,
            headers: Array.from(response.headers),
            bytes: await response.arrayBuffer(),
          }
        } finally {
          requests.delete(data.id)
        }
      }
      if (method === 'open') {
        const abort = new AbortController()
        const epoch = generation
        const input = data.uplink ? new PassThrough({ objectMode: true }) : undefined
        const source = await ctx.typertGateway.wireStream.open(
          data.endpoint,
          data.payload,
          input,
          peer,
          abort.signal,
        )
        if (epoch !== generation) {
          abort.abort()
          input?.destroy()
          throw new Error('工作台会话已结束')
        }
        const id = randomUUID()
        streams.set(id, { values: source[Symbol.asyncIterator](), input, abort })
        return id
      }
      if (method === 'cancel') return cancel(data)
      const item = streams.get(data.id)
      if (!item) return { done: true }
      if (method === 'next') {
        try {
          const result = await item.values.next()
          if (result.done) await cancel(data.id)
          return { done: !!result.done, value: result.value }
        } catch (error) {
          await cancel(data.id)
          throw error
        }
      }
      if (method === 'push') {
        item.input?.write(data.value)
        return
      }
      if (method === 'end') {
        item.input?.end()
        return
      }
      throw new Error('未知工作台请求')
    },
  }
}

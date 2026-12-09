// Keep the upstream plugin route registry. All desktop requests originate in
// the authenticated Ovia bridge and are dispatched in memory.
import { Readable, Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import { Service } from '@deepseek-ai/cordis'
import { WebServer } from '@deepseek-ai/dsh-host-webserver'

export default class OviaResources extends WebServer {
  async [Service.init]() {
    this.ctx.provide('webApp', { getAdvertisedUrl: () => 'Unui' })
  }
  getOrigin() {
    return 'http://ovia.invalid'
  }

  async readResource(request, peer, connection) {
    const url = new URL(request.url)
    const route = this.responderFor(url.pathname)
    if (!route?.handler || !connection) return super.readResource(request, peer)
    // Classic registered handlers use the same Host/cookie checks as upstream.
    // Mint the loopback owner cookie entirely inside this worker, after admission.
    const host = '127.0.0.1'
    let cookie
    const launch = new URL(connection.authenticatedUrl('http://' + host + '/'))
    connection.authorizeIndex(
      { method: 'GET', url: launch.pathname + launch.search, headers: { host } },
      {
        writeHead(_status, headers) {
          cookie = headers['set-cookie']?.split(';')[0]
        },
        end() {},
      },
    )
    if (!cookie) throw new Error('本地插件请求认证失败')
    const input = request.body ? Readable.fromWeb(request.body) : Readable.from([])
    Object.assign(input, {
      method: request.method,
      url: url.pathname + url.search,
      headers: { ...Object.fromEntries(request.headers), host, cookie, origin: 'http://' + host },
      socket: { remoteAddress: host },
    })
    const headers = new Headers()
    const chunks = []
    const response = new Writable({
      write(chunk, _encoding, next) {
        chunks.push(Buffer.from(chunk))
        next()
      },
    })
    Object.assign(response, {
      statusCode: 200,
      setHeader: (name, value) => headers.set(name, value),
      writeHead(status, values = {}) {
        this.statusCode = status
        for (const [name, value] of Object.entries(values)) headers.set(name, value)
        return this
      },
    })
    const done = finished(response)
    await route.handler(input, response)
    await done
    return new Response([204, 205, 304].includes(response.statusCode) ? null : Buffer.concat(chunks), {
      status: response.statusCode,
      headers,
    })
  }
}

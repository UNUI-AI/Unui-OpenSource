// Bidirectional requests over a Node worker port. Abort belongs to the caller
// and also reaches the receiving fetch or user question.
exports.connect = function connect(port, handle, event) {
  let sequence = 0
  let closed
  const outgoing = new Map()
  const incoming = new Map()
  function close(error = new Error('日常工作区已关闭')) {
    closed = error
    for (const pending of outgoing.values()) pending.reject(error)
    outgoing.clear()
    for (const controller of incoming.values()) controller.abort()
    incoming.clear()
  }
  port.on('message', async message => {
    const { type, id, method, data } = message
    if (type === 'event') return event?.(method, data)
    if (type === 'abort') return incoming.get(id)?.abort()
    if (type === 'reply') {
      const pending = outgoing.get(id)
      if (!pending) return
      if (message.error !== undefined) pending.reject(new Error(message.error))
      else pending.resolve(data)
      return
    }
    if (type !== 'request') return
    const controller = new AbortController()
    incoming.set(id, controller)
    try {
      const result = await handle(method, data, controller.signal)
      port.postMessage({ type: 'reply', id, data: result }, result instanceof ReadableStream ? [result] : [])
    } catch (error) {
      port.postMessage({ type: 'reply', id, error: String(error?.message ?? error) })
    } finally { incoming.delete(id) }
  })
  return {
    close,
    event(method, data) { port.postMessage({ type: 'event', method, data }) },
    async request(method, data, signal) {
      if (closed) throw closed
      signal?.throwIfAborted()
      const id = ++sequence
      const pending = Promise.withResolvers()
      outgoing.set(id, pending)
      const abort = () => {
        port.postMessage({ type: 'abort', id })
        pending.reject(new Error('操作已取消'))
      }
      signal?.addEventListener('abort', abort, { once: true })
      try {
        port.postMessage({ type: 'request', method, data, id })
        return await pending.promise
      } finally {
        outgoing.delete(id)
        signal?.removeEventListener('abort', abort)
      }
    },
  }
}

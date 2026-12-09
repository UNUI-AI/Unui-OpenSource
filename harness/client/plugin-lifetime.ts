import type { Context } from '@deepseek-ai/cordis'

// Each mount runs in a fresh isolated world. Invalidate reads before Cordis
// starts withdrawing remote services, even if their disposers run first.
const session = new AbortController()

export function endSession() {
  session.abort()
}

export function pluginLifetime(ctx: Context) {
  const plugin = new AbortController()
  ctx.effect(() => () => plugin.abort())
  return AbortSignal.any([session.signal, plugin.signal])
}

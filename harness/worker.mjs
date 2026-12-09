import { registerHooks } from 'node:module'
import { parentPort, workerData } from 'node:worker_threads'
import { createHarness } from './core.mjs'
import peer from './peer.cjs'
import { unwrapModelReply } from './localProvider.mjs'

// Uninstalled peer dependencies of user-selected, out-of-tree plugins resolve
// against the same Harness SDK that owns their Cordis context.
registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context) }
    catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('@deepseek-ai/')) throw error
      return next(specifier, { ...context, parentURL: import.meta.url })
    }
  },
})

let runtime
const port = peer.connect(parentPort, async (method, data, signal) => {
  if (method === 'open') {
    runtime = await createHarness(workerData, (body, signal) => port.request('model', body, signal).then(unwrapModelReply), (method, args, signal) => port.request(method, args, signal))
    return runtime.boot()
  }
  if (method === 'drag') return runtime?.drag(data, signal)
  if (method === 'call') return runtime.dispatch(data)
  if (method === 'close') return runtime?.close()
  throw new Error('未知的工作台操作')
}, (event, models) => {
  if (event === 'models-updated') runtime?.modelsChanged(models)
})

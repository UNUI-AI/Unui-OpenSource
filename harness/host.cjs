const path = require('node:path')
const { Worker } = require('node:worker_threads')
const { connect } = require('./peer.cjs')

exports.open = async function open(options, handle, crashed) {
  const worker = new Worker(path.join(__dirname, 'worker.mjs'), {
    workerData: options, execArgv: [],
    env: { ...process.env, DSH_HOME: options.home, DSH_TELEMETRY_DISABLED: '1', DSH_PRIMARY_RUNTIME: path.join(__dirname, 'primary-runtime') },
  })
  const port = connect(worker, handle)
  let closing = false
  let failure
  worker.once('error', error => { failure = error; port.close(error) })
  worker.once('exit', code => {
    const error = failure || new Error('日常工作台线程已退出（' + code + '）')
    port.close(error)
    if (!closing) crashed?.(error)
  })
  try {
    const injections = await port.request('open')
    return {
      injections,
      modelsChanged: models => port.event('models-updated', models),
      call: (method, data) => port.request('call', {method, data}),
      drag: (address, signal) => port.request('drag', address, signal),
      async close() {
        closing = true
        const timer = setTimeout(() => { void worker.terminate() }, 6000)
        try { await port.request('close') }
        finally { clearTimeout(timer); port.close(); await worker.terminate() }
      },
    }
  } catch (error) {
    closing = true
    await worker.terminate()
    throw error
  }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const file = require.resolve('../dist-electron/localModels.js')
function load(url = '') {
  process.env.UNUI_CHAT_URL = url
  process.env.UNUI_CHAT_KEY = 'test-only'
  process.env.UNUI_MODELS = 'example,example, second'
  delete require.cache[file]
  return require(file)
}
test('no implicit endpoint or credential', () => {
  const local = load()
  assert.equal(local.modelRequest.url, '')
  assert.deepEqual(local.modelRequest.headers, {})
  assert.deepEqual(local.localModels(), [])
  assert.equal(process.env.UNUI_CHAT_KEY, undefined)
})
test('only explicitly configured models and destination', () => {
  const url = 'http://127.0.0.1:8080/v1/chat/completions'
  const local = load(url)
  assert.equal(local.modelRequest.url, url)
  assert.deepEqual(local.localModels().map(m => m.id), ['example','second'])
  assert.equal(process.env.UNUI_CHAT_KEY, undefined)
})
test('reject insecure remote URLs and embedded credentials', () => {
  for (const url of ['http://example.org','https://u:p@example.org','https://example.org/?key=test','file:///tmp','http://localhost.example.org']) {
    assert.throws(() => load(url))
  }
})

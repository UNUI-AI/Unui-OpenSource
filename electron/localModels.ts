// Configuration is read once by the main process, never passed through renderer IPC.
export interface LocalModel { id: string; publisher?: string; contextWindow?: number; maxOutputTokens?: number; managedDefault?: true }
export const currentWorkspaceAccount = () => 'local'
const endpoint = process.env.UNUI_CHAT_URL?.trim()
const key = process.env.UNUI_CHAT_KEY?.trim()
delete process.env.UNUI_CHAT_KEY
const ids = [...new Set((process.env.UNUI_MODELS || '').split(',').map(id => id.trim()).filter(Boolean))]
const models: LocalModel[] = []
export const modelRequest = { url: '', headers: {} as Record<string,string> }
if (endpoint) {
  const url = new URL(endpoint)
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.hash || url.search ||
      !(url.protocol === 'https:' || (loopback && url.protocol === 'http:'))) {
    throw new Error('Set a secure chat endpoint without credentials, query or fragment')
  }
  modelRequest.url = url.href
  if (key) modelRequest.headers.Authorization = 'Bearer ' + key
  for (const id of ids) models.push({ id, publisher: url.hostname })
}
export const localModels = (): readonly LocalModel[] => models

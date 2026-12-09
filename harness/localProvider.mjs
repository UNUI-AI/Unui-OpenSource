import { EventSourceParserStream } from 'eventsource-parser/stream'
import { LlmAdapter, LlmError } from '@deepseek-ai/dsh-llm'

// Streams are transferred directly over the worker port. JSON completions and HTTP
// failures are tagged by the main process so a provider body cannot impersonate a gateway error.
export function unwrapModelReply(reply) {
  if (reply instanceof ReadableStream) return reply
  if (reply?.kind === 'completion') return reply.data
  if (reply?.kind === 'http-error') {
    throw new LlmError(reply.message, `HTTP_${reply.status}`, { status: reply.status, requestId: reply.requestId })
  }
  throw new Error('模型未返回回复')
}

async function openAiMessage(message, attachments, signal) {
  const content = message.content.filter(b => b.type === 'text').map(b => b.text).join('\n')
  const reasoning = message.content.filter(b => b.type === 'reasoning').map(b => b.text).join('')
  const calls = message.content.filter(b => b.type === 'tool-call')
  let payload = content
  if (message.content.some(block => block.type === 'image' && !block.offloaded)) {
    payload = []
    for (const block of message.content) {
      if (block.type === 'text') payload.push({ type: 'text', text: block.text })
      if (block.type === 'image' && !block.offloaded) {
        const { data } = await attachments.readImage(block.attachment, signal)
        payload.push({ type: 'image_url', image_url: { url: 'data:' + block.attachment.mediaType + ';base64,' + Buffer.from(data).toString('base64') } })
      }
    }
  }
  return { role: message.role, content: payload, ...(reasoning && { reasoning_content: reasoning }), ...(message.role === 'tool' && { tool_call_id: message.toolCallId }),
    ...(calls.length && { tool_calls: calls.map(b => ({ type: 'function', id: b.id, function: { name: b.name, arguments: b.arguments } })) }) }
}

export class LocalProviderAdapter extends LlmAdapter {
  constructor(request, attachments, models) {
    super()
    this.request = request
    this.attachments = attachments
    this.setModels(models)
  }
  setModels(models) {
    this.models = new Map(models.map(model => [model.id, model]))
  }
  async listModels(provider) {
    return Array.from(this.models, ([id, { publisher, contextWindow }]) => ({ provider, id, name: id, ...(contextWindow && { contextWindow }), ...(publisher && { description: publisher }) }))
  }
  async resolveModel(provider, model) {
    const entry = this.models.get(model)
    if (!entry) throw new Error('当前账户没有该模型')
    return { provider, id: model, name: model, ...(entry.contextWindow && { context: { contextWindow: entry.contextWindow } }) }
  }
  async *stream(options) {
    const tools = options.tools?.map(({ name, description, parameters }) => ({ type: 'function', function: { name, description, parameters } }))
    const messages = await Promise.all(options.messages.map(message => openAiMessage(message, this.attachments, options.signal)))
    if (options.system) messages.unshift({ role: 'system', content: options.system })
    const response = await this.request({ model: options.model, messages,
      max_tokens: options.maxTokens, temperature: options.temperature, stop: options.stop, reasoning_effort: options.reasoningEffort,
      ...(tools?.length && { tools }), stream: true, stream_options: { include_usage: true } }, options.signal)
    yield* completionEvents(response, options.signal)
  }
}

async function* chunks(response, signal) {
  if (!(response instanceof ReadableStream)) {
    if (!response.choices?.[0]?.message) throw new Error('模型未返回回复')
    yield response
    return
  }
  const events = response.pipeThrough(new TextDecoderStream(), { signal }).pipeThrough(new EventSourceParserStream())
  for await (const event of events) {
    if (event.data.trim() === '[DONE]') return
    const chunk = JSON.parse(event.data)
    if (chunk.error) throw new Error(chunk.error.message || '模型响应中断')
    yield chunk
  }
}

function isTokenCount(value) {
  return Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
}

function tokenUsage(raw) {
  if (!isTokenCount(raw?.prompt_tokens) || !isTokenCount(raw.completion_tokens)) return
  const prompt = raw.prompt_tokens
  const output = raw.completion_tokens
  const usage = { inputTokens: prompt, outputTokens: output }
  const total = prompt + output
  if (isTokenCount(total) && (raw.total_tokens == null || raw.total_tokens === total)) {
    usage.totalTokens = total
  }
  const cached = raw.prompt_tokens_details?.cached_tokens ?? raw.prompt_cache_hit_tokens
  if (isTokenCount(cached) && cached <= prompt) {
    // LocalProvider includes cache hits in prompt_tokens. Harness counts them separately.
    usage.inputTokens -= cached
    usage.cacheReadTokens = cached
  }
  const reasoning = raw.completion_tokens_details?.reasoning_tokens
  if (isTokenCount(reasoning) && reasoning <= output) usage.reasoningTokens = reasoning
  return usage
}

async function* completionEvents(response, signal) {
  const blocks = new Map()
  let usage
  let finish
  let index = 0
  for await (const chunk of chunks(response, signal)) {
    usage = chunk.usage ?? usage
    const choice = chunk.choices?.[0]
    if (!choice) continue
    const delta = choice.delta ?? choice.message ?? {}
    finish = choice.finish_reason ?? finish
    for (const [type, text] of [['reasoning', delta.reasoning_content], ['text', delta.content]]) {
      if (typeof text !== 'string' || !text) continue
      if (!blocks.has(type)) {
        blocks.set(type, { index: index++, block: { type, text: '' } })
        yield { type: 'block-start', index: blocks.get(type).index, blockType: type }
      }
      const item = blocks.get(type)
      item.block.text += text
      yield { type: type + '-delta', index: item.index, text }
    }
    for (const [position, part] of (delta.tool_calls ?? []).entries()) {
      const key = 'call-' + (part.index ?? position)
      if (!blocks.has(key)) {
        blocks.set(key, { index: index++, block: { type: 'tool-call', id: '', name: '', arguments: '' } })
        yield { type: 'block-start', index: blocks.get(key).index, blockType: 'tool-call' }
      }
      const item = blocks.get(key)
      item.block.id += part.id ?? ''
      item.block.name += part.function?.name ?? ''
      const args = part.function?.arguments ?? ''
      item.block.arguments += args
      yield { type: 'tool-call-delta', index: item.index, id: item.block.id, name: item.block.name, argumentsDelta: args }
    }
  }
  if (response instanceof ReadableStream && !finish) throw new Error('模型响应提前结束，请重试')
  for (const item of blocks.values()) yield { type: 'block-end', ...item }
  const counts = tokenUsage(usage)
  if (counts) yield { type: 'usage', usage: counts }
  const hasCalls = [...blocks.values()].some(item => item.block.type === 'tool-call')
  yield { type: 'finish', reason: { kind: hasCalls ? 'tool-calls' : finish === 'length' ? 'max-tokens' : 'stop' } }
}

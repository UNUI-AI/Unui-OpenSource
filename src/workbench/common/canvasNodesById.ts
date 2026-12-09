import type { GenerationCanvasNode } from '../generationCanvas/model/generationCanvasTypes'

const nodesByIdCache = new WeakMap<readonly GenerationCanvasNode[], Map<string, GenerationCanvasNode>>()

export function canvasNodesById(nodes: readonly GenerationCanvasNode[]) {
  const cached = nodesByIdCache.get(nodes)
  if (cached) return cached
  const next = new Map(nodes.map((candidate) => [candidate.id, candidate]))
  nodesByIdCache.set(nodes, next)
  return next
}

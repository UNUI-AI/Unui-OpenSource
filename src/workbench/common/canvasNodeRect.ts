import { resolveNodeVisualSize } from '../generationCanvas/nodes/nodeSizing'
import type { GenerationCanvasNode } from '../generationCanvas/model/generationCanvasTypes'

export function canvasNodeRect(node: GenerationCanvasNode) {
  const size = resolveNodeVisualSize(node)
  return { x: node.position.x, y: node.position.y, width: size.width, height: size.height }
}

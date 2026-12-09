import { useGenerationCanvasStore } from '../generationCanvas/store/generationCanvasStore'

export function readCanvasGraph() {
  const { nodes, edges } = useGenerationCanvasStore.getState()
  return { nodes, edges }
}

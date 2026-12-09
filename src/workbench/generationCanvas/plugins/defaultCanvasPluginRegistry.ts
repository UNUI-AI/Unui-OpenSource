import { isCanvasPluginFeatureEnabled } from './canvasPluginFeatureFlag'
import { createCanvasPluginRegistry } from './canvasPluginRegistry'

export const canvasPluginRegistry = createCanvasPluginRegistry({
  enabled: isCanvasPluginFeatureEnabled(),
  oviaVersion: '0.21.0',
  builtInNodeTypes: ['text', 'character', 'scene', 'image', 'keyframe', 'video', 'shot', 'output', 'panorama', 'director', 'model3d', 'whiteboard', 'audio', 'clip'],
})


import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { attachWebGLContextRecovery } from '../generationCanvas/nodes/director/scene/webglContextRecovery'

export function CanvasContextRecovery() {
  const { gl, invalidate } = useThree()
  useEffect(() => attachWebGLContextRecovery(gl.domElement, invalidate), [gl, invalidate])
  return null
}

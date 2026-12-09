import { SurfacePortWireError } from '../../../electron/shared/surfacePortBinding'

export function assertExecutionCurrent(request: { signal: AbortSignal; assertCurrent(): void }): void {
  if (request.signal.aborted) throw new SurfacePortWireError('capability_cancelled')
  request.assertCurrent()
}

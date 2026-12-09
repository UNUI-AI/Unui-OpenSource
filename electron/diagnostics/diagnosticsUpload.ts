import type { DiagnosticsSubmitResult } from '../shared/contracts/diagnostics'
export async function submitDiagnosticsBundle(_collect: () => Promise<Uint8Array>): Promise<DiagnosticsSubmitResult> {
  return { ok: false, reason: 'unavailable' }
}

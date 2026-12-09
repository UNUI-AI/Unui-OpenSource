import { useAsyncRead } from '../../hooks/useAsyncRead'
import React from 'react'
import { getDesktopBridge } from '../../desktop/bridge'
import type { ModelUsageRow } from '../../../electron/shared/contracts/modelSettingsAccount'

export function useModelUsage(vendor: string) {
  const [revision, refresh] = React.useReducer(n => n + 1, 0)
  const read = React.useCallback(async () => (await getDesktopBridge()?.onboarding?.modelUsage?.(vendor)) ?? null, [vendor])
  const { value, failed } = useAsyncRead(read, revision)
  const periods = failed ? null : value
  return { periods, refresh }
}

export function usageTotal(rows: ModelUsageRow[]) {
  return rows.reduce<{ runs: number; credits: number | null }>((sum, row) => ({
    runs: sum.runs + row.runs,
    credits: sum.credits === null || row.credits === null ? null : sum.credits + row.credits,
  }), { runs: 0, credits: 0 })
}

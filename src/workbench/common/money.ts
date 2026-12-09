import { formatMoney } from './formatMoney'

export function formatNanoCredits(nanos: number | bigint) {
  const n = BigInt(nanos)
  const abs = n < 0n ? -n : n
  const fraction = String(abs % 1000000000n).padStart(9, '0').replace(/0+$/, '')
  return (n < 0n ? '-' : '') + String(abs / 1000000000n) + (fraction ? '.' + fraction : '')
}

export function formatCreditValue(value: number, locale: string): string {
  return value.toLocaleString(locale, value !== 0 && Math.abs(value) < 0.01
    ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 })
}


/** Parse at most two fractional digits without floating point multiplication. */
export function parseFen(amount: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return 0
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export function formatFen(fen: number, locale: string): string {
  return formatMoney(locale, 'CNY', fen / 100)
}

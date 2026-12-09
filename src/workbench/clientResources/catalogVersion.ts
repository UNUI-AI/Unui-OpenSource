/** Catalogs also accept historic short versions such as v2 and 2.1. */
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'variant' })
const release = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([A-Za-z0-9.-]+))?(?:\+[A-Za-z0-9.-]+)?$/i
export function compareCatalogVersions(left: string, right: string): number {
  const a = release.exec(left)
  const b = release.exec(right)
  if (!a || !b) return natural.compare(left, right)
  for (let index = 1; index <= 3; index++) {
    const order = natural.compare(a[index] ?? '0', b[index] ?? '0')
    if (order) return order
  }
  if (!a[4] || !b[4]) return Number(!!b[4]) - Number(!!a[4])
  const aParts = a[4].split('.')
  const bParts = b[4].split('.')
  for (let i = 0; i < Math.min(aParts.length, bParts.length); i++) {
    const x = aParts[i],
      y = bParts[i]
    const numericX = /^\d+$/.test(x),
      numericY = /^\d+$/.test(y)
    if (numericX !== numericY) return numericX ? -1 : 1
    const order = numericX ? natural.compare(x, y) : x === y ? 0 : x < y ? -1 : 1
    if (order) return order
  }
  return aParts.length - bParts.length
}

/** An opaque version label has no ordering. An explicitly republished artifact is still installable. */
export function hasResourceUpdate(
  remote: { version: string; sha256?: string },
  local: { version: string; sha256: string },
): boolean {
  if (!release.test(remote.version) || !release.test(local.version)) return remote.sha256 !== local.sha256
  const order = compareCatalogVersions(remote.version, local.version)
  return order > 0 || (order === 0 && remote.sha256 !== local.sha256)
}

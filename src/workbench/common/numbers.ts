export function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/** Viewport/camera limits historically favor the upper edge when the available range is inverted. */
export function clampToUpperBound(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function evenDimension(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2)
}

export function gridColumns(count: number): number {
  if (count <= 1) return 1
  return Math.min(4, Math.ceil(Math.sqrt(count)))
}

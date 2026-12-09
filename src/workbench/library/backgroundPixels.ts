/** Clear connected pixels close to the sampled background colour. Without a
 * sample, use the most common colour on the visible image border. */
export function clearBackground(data: Uint8ClampedArray, width: number, height: number, point?: {x:number; y:number}): boolean {
  const border: number[] = []
  for (let x = 0; x < width; x++) {
    border.push(x)
    if (height > 1) border.push((height - 1) * width + x)
  }
  for (let y = 1; y < height - 1; y++) {
    border.push(y * width)
    if (width > 1) border.push(y * width + width - 1)
  }
  let sample: number
  if (point) {
    sample = Math.min(height-1, Math.max(0,Math.floor(point.y*height))) * width +
      Math.min(width-1, Math.max(0,Math.floor(point.x*width)))
  } else {
    const counts = new Map<number,number>()
    let max = 0
    sample = -1
    for (const pixel of border) {
      const i = pixel * 4
      if (!data[i+3]) continue
      const key = (data[i] >> 4) * 256 + (data[i+1] >> 4) * 16 + (data[i+2] >> 4)
      const count = (counts.get(key) ?? 0) + 1
      counts.set(key,count)
      if (count > max) { max = count; sample = pixel }
    }
    // On a complex border let the user identify the background explicitly.
    if (sample < 0 || max < border.length * 0.22) return false
  }
  const i = sample * 4
  if (!data[i+3]) return false
  const r = data[i], g = data[i+1], b = data[i+2]
  let current = 0, end = 0
  const queue = new Uint32Array(width * height)
  function visit(pixel: number) {
    const k = pixel * 4
    if (!data[k+3] || Math.max(Math.abs(data[k]-r), Math.abs(data[k+1]-g), Math.abs(data[k+2]-b)) > 32) return
    data[k+3] = 0
    queue[end++] = pixel
  }
  if (point) visit(sample)
  else for (const pixel of border) visit(pixel)
  while (current < end) {
    const pixel = queue[current++], x = pixel % width
    if (x > 0) visit(pixel-1)
    if (x+1 < width) visit(pixel+1)
    if (pixel >= width) visit(pixel-width)
    if (pixel+width < queue.length) visit(pixel+width)
  }
  return end > 0
}

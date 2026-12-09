export type Point = { x: number; y: number }
export type Mark = {
  kind: 'pen' | 'erase' | 'text' | 'rectangle' | 'ellipse'
  points: Point[]
  color: string
  text?: string
}

function geometry(mark: Mark, w: number, h: number) {
  const path = new Path2D()
  const first = mark.points[0], last = mark.points[mark.points.length - 1]
  const x = first.x * w, y = first.y * h
  const dx = last.x * w - x, dy = last.y * h - y
  if (mark.kind === 'rectangle') path.rect(x, y, dx, dy)
  else if (mark.kind === 'ellipse') path.ellipse(x + dx / 2, y + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, Math.PI * 2)
  else {
    path.moveTo(x, y)
    for (const p of mark.points) path.lineTo(p.x * w, p.y * h)
    if (mark.points.length === 1) path.lineTo(x + 0.01, y)
  }
  return path
}

export function annotationFontSize(w: number, h: number) { return Math.max(12, Math.max(w,h) / 32) }

// Isolate the annotation eraser from the photograph beneath the layer.
export function paintMarks(layer: HTMLCanvasElement, marks: Mark[], w: number, h: number) {
  if (layer.width !== w) layer.width = w
  if (layer.height !== h) layer.height = h
  const ctx = layer.getContext('2d')!
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const mark of marks) {
    ctx.globalCompositeOperation = mark.kind === 'erase' ? 'destination-out' : 'source-over'
    ctx.strokeStyle = ctx.fillStyle = mark.color
    ctx.lineWidth = Math.max(w,h) / (mark.kind === 'erase' ? 30 : 180)
    if (mark.kind === 'text') {
      ctx.font = annotationFontSize(w,h) + 'px sans-serif'
      ctx.textBaseline = 'top'
      ctx.fillText(mark.text ?? '', mark.points[0].x * w, mark.points[0].y * h)
    } else ctx.stroke(geometry(mark, w, h))
  }
}

export function textMarkSize(canvas: HTMLCanvasElement, mark: Mark) {
  const ctx = canvas.getContext('2d')!
  const size = annotationFontSize(canvas.width, canvas.height)
  ctx.save()
  ctx.font = size + 'px sans-serif'
  const width = ctx.measureText(mark.text ?? '').width / canvas.width
  ctx.restore()
  return {width, height: size * 1.2 / canvas.height}
}

export function hitMark(canvas: HTMLCanvasElement, mark: Mark, p: Point) {
  if (mark.kind === 'erase') return false
  const { width:w, height:h } = canvas
  const x = p.x * w, y = p.y * h
  const ctx = canvas.getContext('2d')!
  ctx.save()
  let hit: boolean
  if (mark.kind === 'text') {
    const {width,height} = textMarkSize(canvas, mark), start = mark.points[0]
    hit = p.x >= start.x && p.x <= start.x + width && p.y >= start.y && p.y <= start.y + height
  } else {
    const path = geometry(mark,w,h)
    ctx.lineWidth = Math.max(w,h)/180 + 12*w/Math.max(1,canvas.getBoundingClientRect().width)
    hit = ctx.isPointInStroke(path,x,y) || (mark.kind !== 'pen' && ctx.isPointInPath(path,x,y))
  }
  ctx.restore()
  return hit
}

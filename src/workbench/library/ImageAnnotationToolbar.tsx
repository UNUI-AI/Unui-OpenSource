import React from 'react'
import { createPortal } from 'react-dom'
import { IconArrowBackUp, IconArrowForwardUp, IconCircle, IconEraser, IconGripVertical, IconPencil, IconPointer, IconBoxMultiple, IconTypography, IconTrash, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { currentFullscreenOverlayTopOffset } from '../../ui/app-shell/windowChrome'
import { WorkbenchButton } from '../../design'
import { annotationFontSize, textMarkSize, hitMark, type Mark, type Point } from './imageAnnotations'
import styles from './ImageAnnotationToolbar.module.css'

type Tool = Mark['kind'] | 'select'

function CanvasTextInput({canvas, at, color, label, onFinish}: {
  canvas: HTMLCanvasElement; at: Point; color: string; label: string; onFinish: (text: string) => void
}) {
  const input = React.useRef<HTMLInputElement>(null)
  const finished = React.useRef(false)
  const [style,setStyle] = React.useState<React.CSSProperties>({})
  React.useLayoutEffect(() => {
    const parent = canvas.parentElement!
    function position() {
      const box = canvas.getBoundingClientRect(), frame = parent.getBoundingClientRect()
      setStyle({left:box.left-frame.left+parent.scrollLeft+at.x*box.width,
        top:box.top-frame.top+parent.scrollTop+at.y*box.height,
        maxWidth:Math.max(2,(1-at.x)*box.width),
        fontSize:annotationFontSize(canvas.width,canvas.height)*box.width/canvas.width})
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(canvas); observer.observe(parent)
    input.current?.focus({preventScroll:true})
    return () => observer.disconnect()
  }, [canvas,at])
  function finish(value: string) {
    if (finished.current) return
    finished.current = true
    onFinish(value)
  }
  return createPortal(<input ref={input} type="text" maxLength={200} aria-label={label}
    className={styles.canvasText} style={{...style,color}} onBlur={e=>finish(e.currentTarget.value)}
    onKeyDown={e=>{
      e.stopPropagation()
      if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault()
        finish(e.key === 'Enter' ? e.currentTarget.value : '')
      }
    }}/>, canvas.parentElement!)
}

function TextSelection({canvas, mark, onDelete, label}: {
  canvas: HTMLCanvasElement; mark: Mark; onDelete: () => void; label: string
}) {
  const frame = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const parent = canvas.parentElement!
    function position() {
      const box = canvas.getBoundingClientRect(), viewport = parent.getBoundingClientRect()
      const bounds = textMarkSize(canvas, mark)
      const x = mark.points[0].x * box.width, y = mark.points[0].y * box.height
      Object.assign(frame.current!.style, {
        left: box.left - viewport.left + parent.scrollLeft + x + 'px',
        top: box.top - viewport.top + parent.scrollTop + y + 'px',
        width: Math.min(bounds.width * box.width, box.width - x) + 'px',
        height: bounds.height * box.height + 'px',
      })
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(canvas); observer.observe(parent)
    return () => observer.disconnect()
  }, [canvas, mark])
  return createPortal(<div ref={frame} className={styles.selection}>
    <button type="button" title={label} aria-label={label} onClick={onDelete}><IconTrash size={13}/></button>
  </div>, canvas.parentElement!)
}

export function ImageAnnotationToolbar({ canvas, initial, busy, onChange, onClose }: {
  canvas: React.RefObject<HTMLCanvasElement | null>
  initial: Mark[]
  busy: boolean
  onChange: (marks: Mark[]) => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const label = (key: string) => t('appShell.image.' + key)
  const [tool, setTool] = React.useState<Tool>('pen')
  const [color, setColor] = React.useState('#df302c')
  const [textAt, setTextAt] = React.useState<Point | null>(null)
  const [shapes, setShapes] = React.useState(false)
  const [versions, setVersions] = React.useState<Mark[][]>([initial])
  const [index, setIndex] = React.useState(0)
  const marks = versions[index]
  const [selected, setSelected] = React.useState<Mark | null>(null)
  const [offset,setOffset] = React.useState<Point>({x:0,y:0})
  const grip = React.useRef<Point | null>(null)
  const bar = React.useRef<HTMLDivElement>(null)
  const shape = tool === 'rectangle' || tool === 'ellipse'

  React.useEffect(() => {
    const el = canvas.current
    if (!el || busy) return
    const previousCursor = el.style.cursor
    const idleCursor = tool === 'text' ? 'text' : tool === 'select' ? 'default' : 'crosshair'
    el.style.cursor = idleCursor
    let draft: Mark[] | null = null
    let target = -1, origin: Point, pointer: number | null = null
    const point = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return { x:(e.clientX-r.left)/r.width, y:(e.clientY-r.top)/r.height }
    }
    const findTarget = (p: Point) => {
      if (tool !== 'text' && tool !== 'select') return -1
      for (let i = marks.length - 1; i >= 0; i--) {
        if ((tool === 'select' || marks[i].kind === 'text') && hitMark(el, marks[i], p)) return i
      }
      return -1
    }
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || pointer !== null) return
      origin = point(e)
      target = findTarget(origin)
      setSelected(marks[target]?.kind === 'text' ? marks[target] : null)
      if (tool === 'text' && target < 0) {
        e.preventDefault()
        // Finish the previous label before placing the next caret.
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
        setTextAt(origin)
        return
      }
      if (target >= 0) {
        el.style.cursor = 'grabbing'
      } else if (tool === 'select') return
      else {
        draft = [...marks, {kind:tool, points:[origin], color}]
        onChange(draft)
      }
      pointer = e.pointerId
      el.setPointerCapture(pointer)
    }
    const move = (e: PointerEvent) => {
      const p = point(e)
      if (pointer === null) {
        el.style.cursor = findTarget(p) >= 0 ? 'grab' : idleCursor
        return
      }
      if (e.pointerId !== pointer) return
      if (target >= 0) {
        draft = marks.slice()
        const mark = marks[target]
        let dx = p.x - origin.x, dy = p.y - origin.y
        if (mark.kind === 'text') {
          const bounds = textMarkSize(el, mark)
          const anchor = mark.points[0]
          dx = Math.max(-anchor.x, Math.min(dx, Math.max(0, 1 - bounds.width) - anchor.x))
          dy = Math.max(-anchor.y, Math.min(dy, Math.max(0, 1 - bounds.height) - anchor.y))
        }
        draft[target] = {...mark, points:mark.points.map(q => ({x:q.x+dx, y:q.y+dy}))}
        if (mark.kind === 'text') setSelected(draft[target])
      } else if (draft) {
        const mark = draft[draft.length-1]
        if (tool === 'rectangle' || tool === 'ellipse') mark.points = [origin,p]
        else mark.points.push(p)
      }
      if (draft) onChange(draft)
    }
    const finish = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      const result = draft
      pointer = null; draft = null
      if (result && e.type === 'pointerup') {
        setVersions([...versions.slice(0,index+1), result]); setIndex(index+1)
      } else {
        onChange(marks)
        setSelected(marks[target]?.kind === 'text' ? marks[target] : null)
      }
      el.style.cursor = findTarget(point(e)) >= 0 ? 'grab' : idleCursor
    }
    el.addEventListener('pointerdown',down)
    el.addEventListener('pointermove',move)
    el.addEventListener('pointerup',finish)
    el.addEventListener('lostpointercapture',finish)
    return () => {
      el.style.cursor = previousCursor
      if (draft) onChange(marks)
      el.removeEventListener('pointerdown',down)
      el.removeEventListener('pointermove',move)
      el.removeEventListener('pointerup',finish)
      el.removeEventListener('lostpointercapture',finish)
    }
  }, [canvas,busy,tool,color,marks,versions,index,onChange])

  function history(next: number) {
    setSelected(null); setIndex(next); onChange(versions[next])
  }
  const action = (key: string, icon: React.ReactNode, click: () => void, pressed?: boolean, disabled = false) =>
    <button type="button" title={label(key)} aria-label={label(key)} aria-pressed={pressed} disabled={busy || disabled} onClick={click}>{icon}</button>
  function choose(next: Tool) { setSelected(null); setTool(next); setShapes(false) }
  return <>
    <div ref={bar} role="toolbar" aria-label={label('annotate')} className={styles.bar} style={{transform:`translate(${offset.x}px,${offset.y}px)`}}>
      <button type="button" className={styles.handle} title={label('dragTools')} aria-label={label('dragTools')}
        onDoubleClick={() => setOffset({x:0,y:0})} onPointerDown={e => {
          grip.current = {x:e.clientX-offset.x,y:e.clientY-offset.y}; e.currentTarget.setPointerCapture(e.pointerId)
        }} onPointerMove={e => {
          if (!grip.current || !bar.current) return
          const rect = bar.current.getBoundingClientRect()
          setOffset({x:Math.max(offset.x-rect.left, Math.min(innerWidth-rect.right+offset.x,e.clientX-grip.current.x)),
            y:Math.max(offset.y-rect.top+currentFullscreenOverlayTopOffset(), Math.min(innerHeight-rect.bottom+offset.y,e.clientY-grip.current.y))})
        }} onLostPointerCapture={() => { grip.current=null }}><IconGripVertical size={16}/></button>
      {action('selectMark',<IconPointer size={19}/>,()=>choose('select'),tool==='select')}
      {action('drawMark',<IconPencil size={19}/>,()=>choose('pen'),tool==='pen')}
      {action('textMark',<IconTypography size={19}/>,()=>choose('text'),tool==='text')}
      {action('shapeMark',tool==='ellipse'?<IconCircle size={19}/>:<IconBoxMultiple size={19}/>,()=>{
        setSelected(null)
        if (!shape) setTool('rectangle')
        setShapes(!shapes)
      },shape)}
      <label className={styles.color} title={label('penColor')}><span style={{background:color}}/>
        <input type="color" disabled={busy} aria-label={label('penColor')} value={color} onChange={e=>setColor(e.target.value)}/></label>
      {action('eraser',<IconEraser size={19}/>,()=>choose('erase'),tool==='erase')}
      <span className={styles.rule}/>
      {action('undoEdit',<IconArrowBackUp size={19}/>,()=>history(index-1),undefined,index===0)}
      {action('redoEdit',<IconArrowForwardUp size={19}/>,()=>history(index+1),undefined,index+1===versions.length)}
      <span className={styles.rule}/>
      {action('finishMarks',<IconX size={19}/>,onClose)}
    </div>
    {tool==='text' && textAt && canvas.current && <CanvasTextInput key={textAt.x+','+textAt.y} canvas={canvas.current}
      at={textAt} color={color} label={label('markTextHint')} onFinish={value=>{
        if (value.trim()) {
          const next: Mark[] = [...marks,{kind:'text',points:[textAt],color,text:value}]
          setVersions([...versions.slice(0,index+1),next]); setIndex(index+1); onChange(next)
        }
        setTextAt(null)
      }}/>}
    {selected && !busy && !textAt && canvas.current && <TextSelection canvas={canvas.current} mark={selected}
      label={label('deleteTextMark')} onDelete={() => {
        const next = marks.filter(mark => mark !== selected)
        setSelected(null); setVersions([...versions.slice(0,index+1),next]); setIndex(index+1); onChange(next)
      }}/>}
    {shapes && <div className="flex gap-2">{(['rectangle','ellipse'] as const).map(kind=>
      <WorkbenchButton key={kind} disabled={busy} aria-pressed={tool===kind} onClick={()=>choose(kind)}>{label(kind)}</WorkbenchButton>)}</div>}
  </>
}

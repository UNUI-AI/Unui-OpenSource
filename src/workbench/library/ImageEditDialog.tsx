import React from 'react'
import { IconArrowUp, IconDownload, IconFlipHorizontal, IconPencil, IconArrowBackUp, IconEraser, IconCrop, IconScissors } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { DesignModal, WorkbenchButton } from '../../design'
import { currentFullscreenOverlayTopOffset } from '../../ui/app-shell/windowChrome'
import { InlineAlert } from '../../design/feedback'


import { ImageAnnotationToolbar } from './ImageAnnotationToolbar'
import { paintMarks, type Mark } from './imageAnnotations'

import ImageCropGridOverlay, { type CropGridResult } from '../generationCanvas/nodes/render/ImageCropGridOverlay'
import { CROP_ONLY, defaultCropRect } from '../generationCanvas/nodes/render/cropGridGeometry'
import { selectionToPixelRect } from '../generationCanvas/components/screenshotCropGeometry'

const cropShapes = { free: undefined, square: 1, landscape: 16/9, portrait: 9/16, circle: 1 }
type CropShape = keyof typeof cropShapes
type Point = { x: number; y: number }
type Edit = { marks: Mark[] } | { flip: true } | { points: Point[]; color: string; erase: boolean; width: number }
  | { raster: ImageBitmap }

export function ImageEditDialog({ src, description, download, onClose, onGenerate, thumbnails, onSelect }: {
  src: string
  thumbnails: { id:number; url:string; prompt:string }[]
  onSelect: (id:number) => void
  description: string
  download: React.ReactNode
  onClose: () => void
  onGenerate: (prompt: string, image: ArrayBuffer) => Promise<void>
}) {
  const { t } = useTranslation()
  const label = (key: string) => t('appShell.image.' + key)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const original = React.useRef<HTMLImageElement | null>(null)
  const edits = React.useRef<Edit[]>([])
  const stroke = React.useRef<Point[] | null>(null)
  const [ready, setReady] = React.useState(false)
  const [changed, setChanged] = React.useState(false)
  const [zoom, setZoom] = React.useState(false)
  const [tool, setTool] = React.useState<'annotate' | 'erase' | 'resize' | null>(null)
  const drawing = tool === 'erase'
  const activeMarks = React.useRef<Mark[]>([])
  const initialMarks = React.useRef<Mark[]>([])
  const layer = React.useRef<HTMLCanvasElement | null>(null)
  const [brush, setBrush] = React.useState(32)
  const [cropShape, setCropShape] = React.useState<CropShape>('free')
  const crop = React.useRef<CropGridResult>({rect:defaultCropRect(CROP_ONLY),cols:[],rows:[]})
  const updateCrop = React.useCallback((draft: CropGridResult) => { crop.current = draft }, [])
  const promptInput = React.useRef<HTMLInputElement>(null)
  const [prompt, setPrompt] = React.useState('')
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const submitting = React.useRef(false)

  const redraw = React.useCallback(() => {
    const el = canvas.current, image = original.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx || !image) return
    let base: HTMLImageElement | ImageBitmap = image
    let start = 0
    for (let index = edits.current.length - 1; index >= 0; index--) {
      const edit = edits.current[index]
      if ('raster' in edit) {
        base = edit.raster
        start = index + 1
        break
      }
    }
    const width = base instanceof HTMLImageElement ? base.naturalWidth : base.width
    const height = base instanceof HTMLImageElement ? base.naturalHeight : base.height
    if (el.width !== width) el.width = width
    if (el.height !== height) el.height = height
    const layers = edits.current.slice(start)
    ctx.clearRect(0, 0, el.width, el.height)
    // Later flips affect the image and every stroke drawn before them.
    const mirrored = layers.filter(edit => 'flip' in edit).length % 2 === 1
    function mirror() { ctx!.translate(el!.width, 0); ctx!.scale(-1, 1) }
    ctx.save()
    if (mirrored) mirror()
    ctx.drawImage(base, 0, 0, el.width, el.height)
    function drawMarks(marks: Mark[]) {
      if (!marks.length) return
      layer.current ??= document.createElement('canvas')
      paintMarks(layer.current, marks, width, height)
      ctx!.globalCompositeOperation = 'source-over'
      ctx!.drawImage(layer.current, 0, 0)
    }
    for (const edit of layers) {
      if ('marks' in edit) { drawMarks(edit.marks); continue }
      if ('flip' in edit) { mirror(); continue }
      if (!('points' in edit)) continue
      const [first, ...rest] = edit.points
      ctx.globalCompositeOperation = edit.erase ? 'destination-out' : 'source-over'
      ctx.lineWidth = Math.max(el.width, el.height) * edit.width
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.strokeStyle = edit.color
      ctx.beginPath()
      ctx.moveTo(first.x * width, first.y * height)
      if (!rest.length) ctx.lineTo(first.x * width + 0.01, first.y * height)
      for (const pt of rest) ctx.lineTo(pt.x * width, pt.y * height)
      ctx.stroke()
    }
    ctx.restore()
    drawMarks(activeMarks.current)
    setChanged(edits.current.length > 0 || activeMarks.current.length > 0)
  }, [])
  const updateMarks = React.useCallback((marks: Mark[]) => {
    activeMarks.current = marks
    redraw()
  }, [redraw])

  function openMarks() {
    const last = edits.current.at(-1)
    initialMarks.current = last && 'marks' in last ? last.marks : []
    if (last && 'marks' in last) edits.current.pop()
    activeMarks.current = initialMarks.current
    setTool('annotate')
  }
  function finishMarks() {
    if (activeMarks.current.length) edits.current.push({marks:activeMarks.current})
    activeMarks.current = []
    setTool(null); redraw()
  }

  React.useEffect(() => {
    const image = new Image()
    image.onload = () => {
      if (!canvas.current) return
      canvas.current.width = image.naturalWidth
      canvas.current.height = image.naturalHeight
      original.current = image
      redraw()
      setReady(true)
    }
    image.onerror = () => setError('retryImage')
    image.src = src
    return () => {
      image.onload = image.onerror = null
      original.current = null
      for (const edit of edits.current) if ('raster' in edit) edit.raster.close()
      edits.current = []
      activeMarks.current = []; layer.current = null
    }
  }, [src])

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const el = event.currentTarget, rect = el.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
  }

  function useBackgroundPrompt() {
    setTool(null)
    setError('')
    setPrompt(label('removeBgPrompt'))
    promptInput.current?.focus()
  }

  function applyCrop() {
    const source = canvas.current
    if (!source) return
    const {x,y,w,h} = crop.current.rect
    const {sx,sy,sw,sh} = selectionToPixelRect({x,y,width:w,height:h},source.width,source.height)
    const output = new OffscreenCanvas(sw,sh)
    const ctx = output.getContext('2d')!
    if (cropShape === 'circle') {
      ctx.beginPath(); ctx.ellipse(sw/2,sh/2,sw/2,sh/2,0,0,Math.PI*2); ctx.clip()
    }
    ctx.drawImage(source,sx,sy,sw,sh,0,0,sw,sh)
    edits.current.push({raster:output.transferToImageBitmap()})
    setTool(null); redraw()
  }

  async function send() {
    if (tool === 'resize' || submitting.current || !prompt.trim() || !canvas.current || !ready) return
    submitting.current = true
    setBusy(true); setError('')
    try {
      const el = canvas.current
      const blob = await new Promise<Blob | null>(resolve => el.toBlob(resolve, 'image/png'))
      if (!blob || blob.size > 16 * 1024 * 1024) throw Error('invalid_image_reference')
      await onGenerate(prompt.trim(), await blob.arrayBuffer())
      onClose()
    } catch (cause) {
      const msg = String(cause)
      setError(/invalid_image_reference/.test(msg) ? 'referenceSize' : /quota|balance|insufficient/.test(msg) ? 'balance' :
        /content_policy|moderation/.test(msg) ? 'policy' : /timeout|abort/i.test(msg) ? 'timeout' : 'editFailed')
    } finally { submitting.current = false; setBusy(false) }
  }
  const top = currentFullscreenOverlayTopOffset()
  const availableHeight = `calc(100dvh - ${top}px)`
  return <DesignModal opened fullScreen
    styles={{ inner: { top, height: availableHeight }, content: { height: availableHeight } }}
    overlayProps={{ style: { top } }}
    title={label('editImage')} header={title => <div className="flex flex-1 items-center justify-between gap-3 pr-3">{title}<div className="flex items-center gap-2"><WorkbenchButton aria-pressed={zoom} disabled={tool === 'resize'} onClick={() => setZoom(!zoom)}>{zoom?'1:1':label('fitImage')}</WorkbenchButton>{download}</div></div>} onClose={() => { if (!busy) onClose() }}
    closeOnEscape={!busy} closeOnClickOutside={!busy} withCloseButton={!busy}>
    {thumbnails.length > 1 && <nav aria-label={label('history')} className="mb-2 flex gap-2 overflow-auto md:absolute md:left-4 md:top-16 md:bottom-6 md:z-10 md:w-14 md:flex-col">
      {thumbnails.map(item => <button key={item.id} type="button" disabled={busy} aria-pressed={src === item.url} title={item.prompt} onClick={() => {
        if (src === item.url) return
        if ((changed || prompt.trim()) && !window.confirm(label('discardEdit'))) return
        onSelect(item.id)
      }} className={'size-12 shrink-0 overflow-hidden rounded-lg ' + (src === item.url ? 'ring-2 ring-inset ring-ovia-ink' : 'opacity-60 hover:opacity-100')}>
        <img className="size-full object-cover" src={item.url} alt={item.prompt}/>
      </button>)}
    </nav>}
    <div className="mx-auto flex w-full max-w-5xl md:px-12 flex-col items-center gap-4">
      <div className="relative flex w-full overflow-auto" style={{height:`max(160px, calc(${availableHeight} - 230px))`}}>
        <canvas ref={canvas} aria-label={description} style={{margin:'auto',flex:'none',maxHeight:zoom?'none':'100%',maxWidth:zoom?'none':'100%', background:'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 0 0 / 16px 16px', touchAction:(drawing || tool === 'annotate')?'none':'auto', cursor:(drawing || tool === 'annotate')?'crosshair':'default'}}
          className="rounded-xl shadow-lg"
          onPointerDown={e => {
            if (!ready || busy || !drawing || !e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            stroke.current = [point(e)]
            const el = e.currentTarget
            edits.current.push({points:stroke.current,color:'#000',erase:true,width:brush / Math.max(el.width, el.height)}); redraw()
          }}
          onPointerMove={e => { if (e.isPrimary && stroke.current) { stroke.current.push(point(e)); redraw() } }}
          onLostPointerCapture={() => { stroke.current = null }}/>
        {tool === 'resize' && canvas.current && <ImageCropGridOverlay key={cropShape} surface={canvas.current}
          gridSize={CROP_ONLY} aspectRatio={cropShapes[cropShape]} round={cropShape === 'circle'} onDraftChange={updateCrop}/>}
      </div>
      {tool === 'annotate' ? <ImageAnnotationToolbar canvas={canvas} initial={initialMarks.current} busy={busy}
        onChange={updateMarks} onClose={finishMarks}/> : tool !== 'resize' && <div className="flex flex-wrap items-center justify-center gap-2">
        <WorkbenchButton disabled={!ready || busy} onClick={openMarks}><IconPencil size={16}/>{label('annotate')}</WorkbenchButton>
        <WorkbenchButton disabled={!ready || busy} onClick={useBackgroundPrompt}><IconScissors size={16}/>{label('removeBg')}</WorkbenchButton>
        <WorkbenchButton disabled={!ready || busy} variant={tool === 'erase' ? 'primary' : 'default'} aria-pressed={tool === 'erase'}
          onClick={() => setTool(tool === 'erase' ? null : 'erase')}><IconEraser size={16}/>{label('eraser')}</WorkbenchButton>
        <WorkbenchButton disabled={!ready || busy}
          onClick={() => {
            if (!canvas.current) return
            setZoom(false); setCropShape('free')
            setTool('resize')
          }}><IconCrop size={16}/>{label('resizeImage')}</WorkbenchButton>
        <WorkbenchButton disabled={!ready || busy} onClick={() => { edits.current.push({flip:true}); redraw() }}><IconFlipHorizontal size={16}/>{label('mirror')}</WorkbenchButton>
        <WorkbenchButton disabled={!changed || busy} onClick={() => { const last = edits.current.pop(); if (last && 'raster' in last) last.raster.close(); setTool(null); redraw() }}><IconArrowBackUp size={16}/>{label('undoEdit')}</WorkbenchButton>
        {changed && <WorkbenchButton disabled={busy} onClick={() => {
          canvas.current?.toBlob(blob => { if (!blob) return; const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'ovia-edit.png'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000) })
        }}><IconDownload size={16}/>{label('saveEdit')}</WorkbenchButton>}
      </div>}
      {tool === 'erase' && <label className="flex items-center gap-2 text-caption">{label('brushSize')}
        <input type="range" style={{accentColor:'var(--ovia-ink)'}} min={1} max={256} value={brush} onChange={e => setBrush(Number(e.target.value))}/>{brush} {t('appShell.image.pixels')}
      </label>}
      {tool === 'resize' && <div role="group" aria-label={label('cropShapes')} className="flex flex-wrap items-center justify-center gap-2">
        {(Object.keys(cropShapes) as CropShape[]).map(shape =>
          <WorkbenchButton key={shape} variant={shape===cropShape?'primary':'default'} aria-pressed={shape===cropShape} onClick={() => setCropShape(shape)}>
            <span aria-hidden="true" style={{width:shape==='portrait'?9:shape==='landscape'?18:14,height:shape==='landscape'?10:14,border:'1.5px solid currentColor',borderStyle:shape==='free'?'dashed':'solid',borderRadius:shape==='circle'?'50%':2}}/>
            {label('crop_'+shape)}
          </WorkbenchButton>)}
        <WorkbenchButton onClick={() => setTool(null)}>{label('cancelCrop')}</WorkbenchButton>
        <WorkbenchButton variant="primary" onClick={applyCrop}>{label('applyCrop')}</WorkbenchButton>
      </div>}
      <form className="flex w-full max-w-3xl items-center gap-3 rounded-full border border-ovia-line bg-ovia-paper p-2 pl-5 shadow-sm"
        onSubmit={e => { e.preventDefault(); void send() }}>
        <input ref={promptInput} className="min-w-0 flex-1 bg-transparent text-body-sm outline-none" aria-label={label('editPrompt')} placeholder={label('editPrompt')}
          disabled={busy} maxLength={4000} value={prompt} onChange={e => setPrompt(e.target.value)}/>
        <WorkbenchButton type="submit" variant="primary" loading={busy} disabled={!ready || !prompt.trim() || busy || tool==='resize'}><IconArrowUp size={16}/>{label('sendEdit')}</WorkbenchButton>
      </form>
      {error && <InlineAlert tone="error">{label(error)}</InlineAlert>}
    </div>
  </DesignModal>
}

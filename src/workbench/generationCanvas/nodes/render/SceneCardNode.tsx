import { mediaStyles } from '../../../../design/layoutStyles'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../../../utils/cn'
import type { GenerationCanvasNode } from '../../model/generationCanvasTypes'
import { EMPTY_SURFACE_CLASS, UploadFallback } from './CardCommon'
import { useNodeImageUpload } from '../../adapters/useNodeImageUpload'
import { useNodeMediaMeasurement } from '../useNodeMediaMeasurement'
import { DeferredNodeImage } from '../DeferredNodeMedia'
import { canvasImageSourceOf } from '../canvasImageSource'
import { resolveNodeVisualSize } from '../nodeSizing'

type Props = {
  node: GenerationCanvasNode
}

function SceneCardNodeImpl({ node }: Props): JSX.Element {
  const { t } = useTranslation()
  const mediaMeasurement = useNodeMediaMeasurement(node)
  // 卡片图也只挂画布预览（原图只经被计数的缺失分支，见 canvasImageSource）。
  const imageSource = canvasImageSourceOf(node.result)
  const hasImage = Boolean(imageSource)
  const handleUpload = useNodeImageUpload(node.id, 'scene-card-upload')

  return (
    <div className={cn('relative w-full h-full rounded-ovia overflow-hidden bg-ovia-paper')}>
      <div className={cn('relative w-full h-full overflow-hidden', !hasImage && EMPTY_SURFACE_CLASS)}>
        {hasImage ? (
          <DeferredNodeImage
            src={imageSource!}
            onLoad={mediaMeasurement.onImageLoad}
            alt={node.title || ''}
            className={mediaStyles.containedNodeImage}
          />
        ) : (
          <UploadFallback accept="image/*" label={t('generationCommon.card.scene.image')} onUpload={handleUpload} kind="scene" height={resolveNodeVisualSize(node).height} />
        )}
      </div>

    </div>
  )
}

const SceneCardNode = React.memo(SceneCardNodeImpl, (prev, next) => prev.node === next.node)
SceneCardNode.displayName = 'SceneCardNode'
export default SceneCardNode

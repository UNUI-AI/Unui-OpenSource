import { mediaStyles } from '../../../../design/layoutStyles'
import { Surface } from '../../../../design/surface'
import { DesignBadge } from '../../../../design/status'
import { WorkbenchIconButton, WorkbenchButton } from '../../../../design/actions'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { IconMaximize, IconTrash, IconX } from '../../../../vendor/tablerIcons'
import { OviaImage } from '../../../../design/media'
import { orderedVariants, type ShotVariant } from './shotVariants'

/**
 * 历史变体抽屉（合同 v6 §2.9，2026-09-05 用户拍板）。
 *
 * 核心规则就一条：**重生成 = 往这里追加一版，画面格不动；只有在这里显式点「采用」，画面格才换。**
 * 于是"我再试一个"这件事零风险——不满意就关掉抽屉，什么都没变。
 *
 * 抽屉只**看与定**（采用 / 放大 / 删除），自己不出新版本：新的一版只从镜头行浮条的 ↻ 来，一次一版。
 * 原来表头那颗「再出 3 版」（一次连出三版）2026-10-06 按用户拍板删了——「一次出 N 个」没用，
 * 要几版就点几次，批量走编组「生成全部」。
 *
 * 抄的是 Boords「看」与「定」拆成两个动作的**交互结构**，不是它的计费结构：Ovia 每次生成都真实
 * 消耗额度，我们不承诺"预览免费"（合同 §8 不做项）。抽屉降低的是心理成本，不是金钱成本。
 *
 * 每一版带模型/模式/提示词快照与它自己的 `@tag`——没被采用的变体也有 tag，
 * "这版不适合这一镜、但适合下一镜"是真实用法（§2.10）。
 */

type Props = {
  shotIndex: number
  variants: readonly ShotVariant[]
  /** 当前被采用的那一版 id（画面格显示的就是它）；缺省 = 画面格还是最初那次产出。 */
  adoptedVariantId?: string | undefined
  onAdopt: (variant: ShotVariant) => void
  onDelete?: ((variant: ShotVariant) => void) | undefined
  onOpenPreview?: ((variant: ShotVariant) => void) | undefined
  onClose: () => void
}

export default function StoryboardVariantsDrawer({
  shotIndex,
  variants,
  adoptedVariantId,
  onAdopt,
  onDelete,
  onOpenPreview,
  onClose,
}: Props): JSX.Element {
  const { t } = useTranslation()
  const ordered = orderedVariants(variants)
  return (
    <div
      className="mt-2 rounded-ovia border border-ovia-line bg-ovia-paper p-2.5"
      data-storyboard-variants-drawer={shotIndex}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="text-caption font-medium text-ovia-ink-80">
          {t('storyboardEditor.variants.title', { index: shotIndex, count: ordered.length })}
        </span>
        <span className="min-w-0 truncate text-micro text-ovia-ink-40">{t('storyboardEditor.variants.hint')}</span>
        <WorkbenchIconButton size="sm" icon={<IconX />}
          type="button"
          onClick={onClose}
          label={t('storyboardEditor.variants.close')}
          className="size-6 shrink-0"
        />
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {ordered.map((variant) => {
          const adopted = variant.id === adoptedVariantId
          return (
            <figure key={variant.id} className="m-0 w-[132px] shrink-0" data-storyboard-variant={variant.id}>
              <Surface padding="none" className="relative h-[100px] overflow-hidden bg-ovia-ink-05">
                <OviaImage
                  src={variant.url}
                  alt={t('storyboardEditor.variants.thumbAlt', { tag: variant.tag })}
                  className={mediaStyles.coverImage}
                />
                <DesignBadge size="xs" variant="overlay" className="absolute bottom-1 left-1 max-w-[calc(100%-8px)] truncate"
                  data-storyboard-output-tag={variant.tag}
                >
                  @{variant.tag}
                </DesignBadge>
                {adopted ? (
                  <DesignBadge size="xs" variant="filled" className="absolute right-1 top-1">
                    {t('storyboardEditor.variants.adopted')}
                  </DesignBadge>
                ) : null}
              </Surface>
              <figcaption className="mt-1 flex flex-col gap-0.5">
                <span className="truncate text-micro text-ovia-ink-60" title={`${variant.modelLabel} · ${variant.modeLabel}`}>
                  {variant.modelLabel} · {variant.modeLabel}
                </span>
                <span className="line-clamp-2 text-micro text-ovia-ink-40" title={variant.prompt}>
                  {variant.prompt}
                </span>
                <div className="mt-0.5 flex items-center gap-1">
                  <WorkbenchButton size="xs" variant="default"
                    type="button"
                    disabled={adopted}
                    onClick={() => onAdopt(variant)}
                    data-storyboard-variant-adopt={variant.id}
                    className="h-6 shrink-0 text-micro"
                  >
                    {adopted ? t('storyboardEditor.variants.adopted') : t('storyboardEditor.variants.adopt')}
                  </WorkbenchButton>
                  {onOpenPreview ? (
                    <WorkbenchIconButton size="sm" icon={<IconMaximize />}
                      type="button"
                      onClick={() => onOpenPreview(variant)}
                      label={t('storyboardEditor.frame.zoom')}
                      className="size-6 shrink-0"
                    />
                  ) : null}
                  {onDelete && !adopted ? (
                    <WorkbenchIconButton size="sm" icon={<IconTrash />}
                      type="button"
                      onClick={() => onDelete(variant)}
                      label={t('storyboardEditor.variants.delete')}
                      className="size-6 shrink-0 hover:bg-workbench-danger-soft hover:text-workbench-danger"
                    />
                  ) : null}
                </div>
              </figcaption>
            </figure>
          )
        })}
      </div>
    </div>
  )
}

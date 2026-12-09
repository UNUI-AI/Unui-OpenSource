import { InlineAlert } from '../../design/feedback'
import { DesignTextInput, DesignTextarea } from '../../design'
import { OviaSegmented } from '../../design/OviaSegmented'
import React, { type JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../utils/cn'
import { DecisionBar } from '../../design'
import type { LibraryPrompt, PromptMediaType } from '../api/promptLibraryApi'
import type { UserPromptDraft } from './useUserPrompts'

type Props = {
  /** 传入则为编辑态(预填),否则新建态。 */
  initial?: LibraryPrompt | null
  onSubmit: (draft: UserPromptDraft) => Promise<void>
  onCancel: () => void
}

const TYPE_OPTIONS: PromptMediaType[] = ['image', 'video']

// 我的库新建/编辑表单(内联在画廊顶部)。标题选填、提示词必填、图/视频自选。
export function UserPromptComposer({ initial, onSubmit, onCancel }: Props): JSX.Element {
  const { t } = useTranslation()
  const [title, setTitle] = React.useState(initial?.title ?? '')
  const [prompt, setPrompt] = React.useState(initial?.prompt ?? '')
  const [promptType, setPromptType] = React.useState<PromptMediaType>(initial?.promptType ?? 'image')
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const promptRef = React.useRef<HTMLTextAreaElement>(null)

  React.useEffect(() => {
    promptRef.current?.focus()
  }, [])

  const submit = async () => {
    const trimmed = prompt.trim()
    if (!trimmed) {
      setError(t('libraries.prompt.composer.required'))
      promptRef.current?.focus()
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSubmit({ title: title.trim() || undefined, prompt: trimmed, promptType })
    } catch (e) {
      setError(e instanceof Error ? e.message : t('libraries.prompt.composer.saveFailed'))
      setSaving(false)
    }
  }


  return (
    <div className={cn('mb-3 p-3.5 rounded-ovia-lg border border-ovia-line bg-ovia-ink-05')}>
      <div className={cn('flex items-center gap-2 mb-2.5')}>
        <b className={cn('text-caption font-semibold text-ovia-ink')}>
          {initial ? t('libraries.prompt.composer.edit') : t('libraries.prompt.composer.create')}
        </b>
        <span className={cn('flex-1')} />
        <OviaSegmented semantics="tabs" density="compact" fit="content" ariaLabel={t('libraries.prompt.composer.typeAria')}
          value={promptType} onChange={setPromptType} options={TYPE_OPTIONS.map(value => ({
            value, label: t(`libraries.prompt.category.${value}` as 'libraries.prompt.category.image'),
          }))}
        />
      </div>

      <DesignTextInput className="mb-2"
        placeholder={t('libraries.prompt.composer.titlePlaceholder')}
        value={title}
        maxLength={60}
        onChange={(e) => setTitle(e.target.value)}
      />
      <DesignTextarea ref={promptRef} autosize={false} rows={4} classNames={{ input: 'resize-none leading-relaxed' }}
        placeholder={t('libraries.prompt.composer.promptPlaceholder')}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void submit()
        }}
      />

      <DecisionBar
        className="mt-2.5"
        leading={error ? <InlineAlert tone="error" as="span">{error}</InlineAlert> : undefined}
        cancelLabel={t('libraries.prompt.composer.cancel')}
        onCancel={onCancel}
        primaryLabel={initial ? t('libraries.prompt.composer.save') : t('libraries.prompt.composer.saveToMine')}
        onPrimary={() => void submit()}
        primaryDisabled={saving}
      />
    </div>
  )
}

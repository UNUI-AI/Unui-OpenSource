import React from 'react'
import { useTranslation } from 'react-i18next'
import { OviaSelect } from '../../design'
import { usePromptLibrary } from '../promptLibrary/usePromptLibrary'
import { useUserPrompts } from '../promptLibrary/useUserPrompts'
import { InlineAlert } from '../../design/feedback'

export function ChatPromptPicker({ host }: { host: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation()
  const remote = usePromptLibrary(true)
  const saved = useUserPrompts(true)
  const [rejected, setRejected] = React.useState(false)
  const prompts = [...saved.items, ...remote.items]
  if (!prompts.length) return null
  return (
    <div className="relative flex flex-wrap items-center justify-end gap-2 px-4 pt-2">
      {rejected && <InlineAlert tone="warning">{t('clientResources.draftUnavailable')}</InlineAlert>}
      <OviaSelect
        value=""
        ariaLabel={t('clientResources.insertPrompt')}
        placeholder={t('clientResources.insertPrompt')}
        searchable
        options={prompts.map((p) => ({
          value: p.id,
          label: p.title,
          group: t(p.origin === 'user' ? 'clientResources.favorites' : 'clientResources.online'),
        }))}
        onChange={(id) => {
          const prompt = prompts.find((p) => p.id === id)
          const target = host.current
          if (!prompt || !target) return
          // The harness and React run in different JS worlds and share this DOM host.
          target.dataset.oviaPromptText = prompt.prompt
          const consumed = !target.dispatchEvent(new Event('ovia-insert-prompt', { cancelable: true }))
          delete target.dataset.oviaPromptText
          setRejected(!consumed)
        }}
      />
    </div>
  )
}

import { memo, useEffect, useState } from 'react'
import type { ChatViewSlotProps } from '@deepseek-ai/dsh-client-ui-chat/src/client/contract/slots.ts'
import { formatRunDuration, LIVE_RUN_CLOCK_INTERVAL_MS } from '@deepseek-ai/dsh-client-ui-chat/src/client/chat/message-chrome.ts'
import css from './RunningStatus.module.css'

interface Props {
  startTime?: number
  paused: boolean
  holding?: boolean
  t: ChatViewSlotProps['t']
}

export const RunningStatus = memo(function RunningStatus({ startTime, paused, holding, t }: Props) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (startTime === undefined || paused || holding) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), LIVE_RUN_CLOCK_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [startTime, paused, holding])

  return (
    <div className={css.status} data-chat-running data-holding={holding ? '' : undefined} aria-hidden={holding || undefined}>
      <span className={css.spinner} aria-hidden="true" data-paused={paused || undefined} />
      <span role="status">{t('chat.processingOlder')}</span>
      {startTime !== undefined && (
        <span className={css.elapsed}>
          {formatRunDuration(now - startTime, t).map(part => part.text).join('')}
        </span>
      )}
    </div>
  )
})

import { useId, useState, type ReactNode } from 'react'
import { IconChevronDown } from '@tabler/icons-react'
import { cn } from '../utils/cn'
import { ICON_TIERS } from './iconTiers'

export type DisclosureSectionProps = {
  title: ReactNode
  summary?: ReactNode
  children: ReactNode
  className?: string
}

/** A compact expandable settings row. Content mounts on expansion. */
export function DisclosureSection({ title, summary, children, className }: DisclosureSectionProps) {
  const [expanded, setExpanded] = useState(false)
  const bodyId = useId()
  return (
    <section className={cn('flex flex-col border-t border-ovia-line-soft pt-2', className)}>
      <button type="button" aria-expanded={expanded} aria-controls={bodyId}
        onClick={() => setExpanded(open => !open)}
        className="group flex w-full items-center gap-2 px-0.5 py-1.5 text-left"
      >
        <span className="text-micro font-semibold text-ovia-ink-60">{title}</span>
        {summary}
        <IconChevronDown {...ICON_TIERS.corner} aria-hidden
          className={cn('ml-auto shrink-0 text-ovia-ink-60 transition-transform duration-ovia-fast', expanded && 'rotate-180')}
        />
      </button>
      {expanded && <div id={bodyId} className="flex flex-col gap-2 pb-1 pt-0.5">{children}</div>}
    </section>
  )
}

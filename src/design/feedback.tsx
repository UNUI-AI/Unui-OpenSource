import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { IconAlertTriangle, IconCircleCheck, IconInfoCircle } from '@tabler/icons-react'
import { cn } from '../utils/cn'
import { OviaLoadingMark } from './identity'

export type InlineAlertTone = 'error' | 'warning' | 'success' | 'info'
export type InlineAlertProps = ComponentPropsWithoutRef<'div'> & {
  tone?: InlineAlertTone
  as?: 'span' | 'div'
  children: ReactNode
}
const noticeIcons = { error: IconAlertTriangle, warning: IconAlertTriangle, success: IconCircleCheck, info: IconInfoCircle }

export function InlineAlert({ tone = 'info', as: Tag = 'div', children, className, role, ...props }: InlineAlertProps) {
  const Icon = noticeIcons[tone]
  return <Tag {...props} role={role ?? (tone === 'error' ? 'alert' : 'status')} data-tone={tone} className={cn(
    'flex items-start gap-2 rounded-ovia-sm border border-ovia-line bg-ovia-bg px-3 py-2 text-caption leading-5 text-ovia-ink-80',
    (tone === 'error' || tone === 'warning') && 'border-ovia-ink-30 font-medium text-ovia-ink',
    className,
  )}><Icon size={16} className="mt-0.5 shrink-0" aria-hidden /><Tag className="min-w-0 break-words">{children}</Tag></Tag>
}

export function LoadingSpinner({ label, className }: { label?: string; className?: string }) {
  return <div className={cn('flex justify-center p-3', className)}><OviaLoadingMark label={label} /></div>
}

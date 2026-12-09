import { InlineAlert } from './feedback'
import { cloneElement, Fragment, isValidElement, useId, type AriaAttributes, type ReactNode } from 'react'
import { cn } from '../utils/cn'

export type FormFieldProps = {
  [attribute: `data-${string}`]: string | undefined
  label: ReactNode
  hint?: string
  hintMarker?: string
  hintEmphasis?: string
  error?: ReactNode
  htmlFor?: string
  className?: string
  grouped?: boolean
  children: ReactNode
}

export function FormField({ label, hint, hintMarker, hintEmphasis, error, htmlFor, grouped = false, children, className, ...attrs }: FormFieldProps) {
  const id = useId()
  const control = !grouped && isValidElement<AriaAttributes & { id?: string }>(children) && children.type !== Fragment ? children : null
  const controlId = control ? htmlFor ?? control.props.id ?? id + '-control' : undefined
  const description = [control?.props['aria-describedby'], hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ') || undefined
  const emphasis = hintEmphasis?.trim()
  const at = emphasis && hint ? hint.indexOf(emphasis) : -1
  return <div {...attrs} role={control ? undefined : 'group'} aria-labelledby={control ? undefined : id}
    aria-describedby={control ? undefined : description}
    className={cn('grid min-w-0 gap-1.5', className)}>
    <label htmlFor={controlId} id={id} className="text-body-sm font-medium text-ovia-ink">{label}</label>
    {!control ? children : cloneElement(control, {
      id: controlId,
      'aria-describedby': description,
      'aria-invalid': error ? true : control.props['aria-invalid'],
    })}
    {hint && <div id={id + '-hint'} className="text-caption text-ovia-ink-60" data-field-hint={hintMarker}>
      {at >= 0 && emphasis ? <>{hint.slice(0, at)}<strong className="font-medium text-ovia-ink" data-field-hint-emphasis>{emphasis}</strong>{hint.slice(at + emphasis.length)}</> : hint}
    </div>}
    {error && <InlineAlert id={id + '-error'} tone="error">{error}</InlineAlert>}
  </div>
}

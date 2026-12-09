import { createElement, type ComponentPropsWithRef } from 'react'
import { cn } from '../utils/cn'

type Container = 'div' | 'section' | 'form' | 'ul' | 'ol' | 'article' | 'aside'
export type SurfaceProps<T extends Container = 'div'> = ComponentPropsWithRef<T> & {
  as?: T
  padding?: 'none' | 'normal'
  framed?: boolean
}

function renderSurface<T extends Container>({ as, padding, framed = true, className, ...props }: SurfaceProps<T>, divided: boolean) {
  return createElement(as ?? 'div', {
    ...props,
    className: cn(
      framed && 'rounded-panel border border-ovia-line bg-ovia-paper',
      (padding ?? (divided ? 'none' : 'normal')) === 'normal' && 'p-4',
      divided && 'divide-y divide-ovia-line-soft',
      divided && (as === 'ul' || as === 'ol') && 'm-0 list-none',
      className,
    ),
  })
}

/** Preserves the native element's form, region or list semantics. */
export function Surface<T extends Container = 'div'>(props: SurfaceProps<T>) {
  return renderSurface(props, false)
}

export function DividedList<T extends Container = 'div'>(props: SurfaceProps<T>) {
  return renderSurface(props, true)
}

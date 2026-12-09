import React from 'react'
import { IconSearch } from '@tabler/icons-react'
import { cn } from '../utils/cn'

export type DesignSearchInputProps = Omit<React.ComponentPropsWithoutRef<'input'>, 'size' | 'onChange' | 'value' | 'type'> & {
  value: string
  onChange: (value: string) => void
  ariaLabel?: string
  size?: 'xs' | 'sm' | 'md'
  trailing?: React.ReactNode
}

/** The forwarded ref and native input attributes belong to the input, not its visual shell. */
export const DesignSearchInput = React.forwardRef<HTMLInputElement, DesignSearchInputProps>(function DesignSearchInput({
  value, onChange, placeholder, ariaLabel, size = 'sm', className, trailing, ...inputProps
}, ref) {
  return (
    <div className={cn(
      'inline-flex min-w-0 items-center gap-1.5 rounded-full border border-ovia-line bg-ovia-paper text-ovia-ink-40 transition-colors duration-ovia-micro focus-within:border-ovia-ink-40',
      { xs: 'h-7 px-2 text-caption', sm: 'h-[30px] px-2.5 text-body-sm', md: 'h-9 px-3 text-body-sm' }[size],
      className,
    )}>
      <IconSearch size={{ xs: 12, sm: 13, md: 14 }[size]} stroke={1.7} className="shrink-0" aria-hidden />
      <input
        {...inputProps}
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel ?? inputProps['aria-label'] ?? placeholder}
        onChange={event => onChange(event.currentTarget.value)}
        className="min-w-0 flex-1 border-0 bg-transparent text-ovia-ink outline-none placeholder:text-ovia-ink-40 [&::-webkit-search-cancel-button]:hidden"
      />
      {trailing}
    </div>
  )
})

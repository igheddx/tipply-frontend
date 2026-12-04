import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { BrandIcon, type BrandIconName, type IconTone } from '../icons/BrandIcons'
import { TipwavePulse } from './TipwavePulse'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: BrandIconName
  loading?: boolean
  /** While loading, show the words next to the indicator. Use when they change to say what is happening ("Connecting…"). */
  keepLabel?: boolean
  block?: boolean
  children?: ReactNode
}

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'
// A busy button is not switched off: keep it at full strength so the loading indicator is easy to see
const BUSY = 'disabled:!opacity-100 disabled:!cursor-wait'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800',
  // Outlined in the brand color with brand text: the outline is what says "button", so it must be clearly visible (3:1 against white, WCAG 1.4.11)
  secondary: 'bg-white text-brand-700 border-[1.5px] border-brand-600 hover:bg-brand-50',
  ghost: 'text-ink-700 hover:bg-slate-100',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
  dangerSolid: 'bg-red-600 text-white hover:bg-red-700'
}

const SIZES: Record<Size, { className: string; icon: number }> = {
  sm: { className: 'h-11 px-3 text-sm sm:h-9', icon: 16 },
  md: { className: 'h-11 px-4 text-sm', icon: 18 },
  lg: { className: 'h-12 px-5 text-base', icon: 20 }
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  keepLabel = false,
  block = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const tone: IconTone = variant === 'primary' || variant === 'dangerSolid' ? 'inverse' : 'brand'
  const iconNode = icon && (
    <BrandIcon name={icon} size={SIZES[size].icon} tone={tone} color={variant === 'danger' ? '#DC2626' : undefined} />
  )
  const pulse = <TipwavePulse size="button" decorative tone={tone === 'inverse' ? 'current' : 'brand'} />
  // Normally the indicator sits on top of the hidden icon and words, which keep their place, so the button does not change size
  const covered = loading && !keepLabel

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size].className} ${block ? 'w-full' : ''} ${loading ? BUSY : ''} ${covered ? 'relative' : ''} ${className}`}
      {...rest}
    >
      {covered ? (
        <>
          <span className="inline-flex items-center justify-center gap-2 opacity-0">
            {iconNode}
            {children}
          </span>
          <span className="absolute inset-0 flex items-center justify-center">{pulse}</span>
        </>
      ) : (
        <>
          {loading ? pulse : iconNode}
          {children}
        </>
      )}
    </button>
  )
}

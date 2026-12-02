import { useId } from 'react'
import './TipwavePulse.css'

export type PulseSize = 'sm' | 'button' | 'md' | 'lg'

interface TipwavePulseProps {
  /** sm: inline in text. button: inside a button. md: a section or card. lg: a whole page. */
  size?: PulseSize
  /** What is being waited for. Read by screen readers; shown on screen with showLabel. */
  label?: string
  showLabel?: boolean
  /** current: one colour, taken from the text around it, for teal and red buttons where the brand colours would not show */
  tone?: 'brand' | 'current'
  /** The surrounding text already says what is happening, so screen readers skip the whole indicator */
  decorative?: boolean
  className?: string
}

/** The official monogram. It is drawn from this file as it is, so its shape and proportions are never redrawn. */
const MARK = '/images/logo/tipwave-monogram.png'
const WIDTH = 476
const HEIGHT = 204

/** The middle of the teal stroke, left to right: along the bar of the T and through the W. In the image's own pixels. */
const WAVE =
  'M27 29.5 H168 C198 29.5 211 40 220 61 L254 150 C259 168 265 178 275 178 C285 178 291 170 298 157 ' +
  'L331 98 C338 86 344 81 353 81 C363 81 369 86 375 99 L401 161 C405 173 409 178 416 178 C425 178 429 172 434 164 L459 124'
/** The middle of the pink arc */
const ARC = 'M286 40 C304 25 324 19 346 19 C386 20 418 40 439 74'

const SIZES: Record<PulseSize, { height: number; label: string }> = {
  sm: { height: 14, label: 'text-sm' },
  button: { height: 22, label: 'text-sm' },
  md: { height: 36, label: 'text-sm' },
  lg: { height: 48, label: 'text-sm' }
}

/**
 * Tipwave's loading indicator: the monogram stays still while a bright highlight runs along its wave. It means "waiting" and
 * nothing else; render it only while something is pending. The motion is all CSS, so there is nothing to clean up.
 */
export function TipwavePulse({
  size = 'md',
  label = 'Loading…',
  showLabel = false,
  tone = 'brand',
  decorative = false,
  className = ''
}: TipwavePulseProps) {
  const maskId = `tw-pulse-${useId().replace(/:/g, '')}`
  const { height, label: labelClass } = SIZES[size]
  const width = Math.round((height * WIDTH) / HEIGHT)
  const layout = size === 'sm' || size === 'button' ? 'flex-row gap-2' : 'flex-col gap-3'

  return (
    <span
      className={`tw-pulse tw-pulse--${tone} inline-flex flex-none items-center justify-center ${layout} ${className}`}
      data-size={size}
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative || undefined}
    >
      <svg width={width} height={height} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="flex-none" aria-hidden="true" focusable="false">
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={WIDTH} height={HEIGHT} style={{ maskType: 'alpha' }}>
          <image href={MARK} width={WIDTH} height={HEIGHT} />
        </mask>
        <filter id={`${maskId}-soft`} filterUnits="userSpaceOnUse" x="0" y="0" width={WIDTH} height={HEIGHT}>
          <feGaussianBlur stdDeviation="9" />
        </filter>
        {tone === 'brand' ? (
          <image href={MARK} width={WIDTH} height={HEIGHT} />
        ) : (
          <rect className="tw-pulse__base" width={WIDTH} height={HEIGHT} fill="currentColor" mask={`url(#${maskId})`} />
        )}
        {/* Everything that moves is cut to the shape of the mark, so no light can spill outside the logo */}
        <g className="tw-pulse__motion" mask={`url(#${maskId})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path className="tw-pulse__arc" d={ARC} strokeWidth="60" />
          <g filter={`url(#${maskId}-soft)`}>
            <path className="tw-pulse__glow tw-pulse__glow--wide" d={WAVE} pathLength={100} strokeWidth="62" />
            <path className="tw-pulse__glow tw-pulse__glow--mid" d={WAVE} pathLength={100} strokeWidth="62" />
            <path className="tw-pulse__glow tw-pulse__glow--core" d={WAVE} pathLength={100} strokeWidth="62" />
          </g>
        </g>
      </svg>
      {!decorative && <span className={showLabel ? `${labelClass} text-ink-500` : 'sr-only'}>{label}</span>}
    </span>
  )
}

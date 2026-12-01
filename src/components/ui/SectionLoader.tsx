import { TipwavePulse } from './TipwavePulse'

/** A card or section that is still loading: holds the space the content will take, with the Tipwave Pulse in the middle. */
export function SectionLoader({ label = 'Loading…', className }: { label?: string; className: string }) {
  return (
    <div className={`flex items-center justify-center ${className}`} aria-busy="true">
      <TipwavePulse label={label} />
    </div>
  )
}

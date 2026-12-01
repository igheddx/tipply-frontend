import { useTheme } from '../../theme/ThemeContext'
import { TipwavePulse } from './TipwavePulse'

interface PageLoaderProps {
  label?: string
  /** Follow the dark theme. Portal screens do; onboarding and login stay light. */
  themed?: boolean
}

/** A full-page loading state: the Tipwave Pulse with its message. */
export function PageLoader({ label = 'Loading…', themed = true }: PageLoaderProps) {
  const { resolved } = useTheme()
  const dark = themed && resolved === 'dark'
  return (
    <div className={`flex min-h-screen flex-col items-center justify-center ${dark ? 'portal-dark bg-surface' : 'bg-surface'}`}>
      <TipwavePulse size="lg" label={label} showLabel />
    </div>
  )
}

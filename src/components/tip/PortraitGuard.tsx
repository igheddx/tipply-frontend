import { useEffect } from 'react'
import { BrandIcon } from '../icons/BrandIcons'

/**
 * The tip page is made to be held upright. Browsers do not let a web page lock the screen's direction (iPhone Safari never does,
 * and Chrome on Android only in full screen), so this does the next best things: it asks for upright where a browser allows it, and on
 * a phone turned sideways it covers the page with a short "turn your phone upright" message instead of showing a squeezed layout
 * where an amount is easy to tap by mistake. A tablet or desktop window (taller than 500 px sideways) is not affected.
 */
export function PortraitGuard() {
  useEffect(() => {
    try {
      const lock = (screen.orientation as any)?.lock
      if (typeof lock === 'function') void Promise.resolve(lock.call(screen.orientation, 'portrait')).catch(() => undefined)
    } catch {
      // not allowed here: the message below still protects the page
    }
  }, [])

  return (
    <div className="portrait-guard" role="status" aria-live="polite">
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
          <BrandIcon name="device" size={28} tone="inverse" />
        </span>
        <p className="mt-4 text-xl font-bold">Turn your phone upright</p>
        <p className="mt-1 text-base text-white/90">The tipping page works best held upright.</p>
      </div>
    </div>
  )
}

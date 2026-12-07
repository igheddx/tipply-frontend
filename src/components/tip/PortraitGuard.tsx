import { useEffect } from 'react'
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
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
            <path d="M10.5 18.5h3" stroke="#FF8FBB" />
          </svg>
        </span>
        <p className="mt-4 text-xl font-bold">Please rotate back to portrait</p>
        <p className="mt-1 text-base text-white/90">Hold your phone upright to use Tipwave.</p>
      </div>
    </div>
  )
}

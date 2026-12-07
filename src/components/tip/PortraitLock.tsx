import { useEffect } from 'react'

/**
 * Keeps the tip page exactly as it looks held upright, even when a phone is turned sideways: nothing reflows. A web page cannot lock
 * the phone's rotation (iPhone Safari never allows it), so when the phone is sideways the whole page is turned back by the same angle,
 * the way an orientation lock looks. It does this only on a short landscape screen (a phone), so a tablet or a desktop window is never
 * turned. The styles are in index.css (`tw-lock-ccw` / `tw-lock-cw` on the page element).
 */
export function PortraitLock() {
  useEffect(() => {
    const html = document.documentElement
    const angleNow = () => {
      const a = (screen.orientation as ScreenOrientation | undefined)?.angle
      const raw = typeof a === 'number' ? a : typeof (window as any).orientation === 'number' ? (window as any).orientation : 0
      return ((raw % 360) + 360) % 360
    }
    const apply = () => {
      const angle = angleNow()
      html.classList.toggle('tw-lock-ccw', angle === 90)
      html.classList.toggle('tw-lock-cw', angle === 270)
    }
    apply()
    try {
      const lock = (screen.orientation as any)?.lock
      if (typeof lock === 'function') void Promise.resolve(lock.call(screen.orientation, 'portrait')).catch(() => undefined)
    } catch {
      // a browser that does not allow it: the turn-back below does the work
    }
    window.addEventListener('orientationchange', apply)
    window.addEventListener('resize', apply)
    screen.orientation?.addEventListener?.('change', apply)
    return () => {
      window.removeEventListener('orientationchange', apply)
      window.removeEventListener('resize', apply)
      screen.orientation?.removeEventListener?.('change', apply)
      html.classList.remove('tw-lock-ccw', 'tw-lock-cw')
    }
  }, [])
  return null
}

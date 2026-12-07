import React from 'react'
import { render } from '@testing-library/react'
import { vi, describe, it, expect, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PortraitLock } from '@/components/tip/PortraitLock'

const setAngle = (angle: number, lock = vi.fn().mockResolvedValue(undefined)) => {
  const listeners: Record<string, () => void> = {}
  Object.defineProperty(window.screen, 'orientation', {
    value: { angle, lock, addEventListener: (t: string, f: () => void) => (listeners[t] = f), removeEventListener: () => {} },
    configurable: true
  })
  return { lock, listeners }
}
const html = () => document.documentElement

afterEach(() => {
  html().classList.remove('tw-lock-ccw', 'tw-lock-cw')
  vi.restoreAllMocks()
})

describe('the tip page held sideways', () => {
  it('does nothing while the phone is upright', () => {
    setAngle(0)
    render(<PortraitLock />)
    expect(html().classList.contains('tw-lock-ccw')).toBe(false)
    expect(html().classList.contains('tw-lock-cw')).toBe(false)
  })

  it('turns the page back one way for one sideways direction and the other way for the other', () => {
    setAngle(90)
    const first = render(<PortraitLock />)
    expect(html().classList.contains('tw-lock-ccw')).toBe(true)
    first.unmount()
    setAngle(270)
    render(<PortraitLock />)
    expect(html().classList.contains('tw-lock-cw')).toBe(true)
    expect(html().classList.contains('tw-lock-ccw')).toBe(false)
  })

  it('follows the phone as it is turned, and leaves the page alone when it goes away', () => {
    const { listeners } = setAngle(0)
    const { unmount } = render(<PortraitLock />)
    Object.defineProperty(window.screen, 'orientation', { value: { angle: 90, addEventListener: () => {}, removeEventListener: () => {} }, configurable: true })
    listeners.change?.()
    window.dispatchEvent(new Event('orientationchange'))
    expect(html().classList.contains('tw-lock-ccw')).toBe(true)
    unmount()
    expect(html().classList.contains('tw-lock-ccw')).toBe(false)
  })

  it('asks the browser to lock upright where it allows, and carries on where it does not', () => {
    const { lock } = setAngle(0, vi.fn().mockRejectedValue(new Error('not allowed')))
    render(<PortraitLock />)
    expect(lock).toHaveBeenCalledWith('portrait')
  })

  it('turns the page only on a short landscape screen, so a tablet or a desktop window is never turned', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'index.css'), 'utf8')
    const block = css.slice(css.indexOf('@media (orientation: landscape) and (max-height: 500px)'))
    expect(block).toMatch(/html\.tw-lock-ccw body \{ transform: translateY\(100dvh\) rotate\(-90deg\); \}/)
    expect(block).toMatch(/html\.tw-lock-cw body \{ transform: translateX\(100dvw\) rotate\(90deg\); \}/)
  })

  it('has no height written in plain viewport units on the tip page, so the turned page sizes itself', () => {
    const files = ['components/tip/TipScreen.tsx', 'components/tip/SongPickerSheet.tsx', 'pages/TippingInterface.tsx', 'components/PaymentSetupModal.tsx']
    for (const f of files) {
      const text = readFileSync(join(__dirname, '..', '..', f), 'utf8')
      const loose = text.split('\n').filter(l => /\b\d+(\.\d+)?d?vh\b/.test(l) && !/tw-dvh/.test(l))
      expect(loose, f).toEqual([])
    }
  })
})

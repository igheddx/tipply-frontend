import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ThemeProvider, usePortalTheme } from '@/theme/ThemeContext'
import { Modal } from '@/components/ui/Modal'

const memoryStorage = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear()
  }
}

// A portal screen that renders its dialog as a sibling, outside the screen's own dark wrapper (as the Dashboard does)
const Screen = () => {
  usePortalTheme()
  return <Modal open title="Remove this device?" onClose={() => undefined}>body</Modal>
}

describe('Modal theme', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('dark'), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is dark in a dark portal even when rendered outside the portal wrapper', () => {
    render(<ThemeProvider><Screen /></ThemeProvider>)
    expect(screen.getByRole('dialog').className).toContain('portal-dark')
  })

  it('stays light outside the portal', () => {
    render(<ThemeProvider><Modal open title="Hi" onClose={() => undefined}>body</Modal></ThemeProvider>)
    expect(screen.getByRole('dialog').className).not.toContain('portal-dark')
  })
})

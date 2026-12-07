import React from 'react'
import { render, screen } from '@testing-library/react'
import { vi, describe, it, expect, afterEach } from 'vitest'
import { PortraitGuard } from '@/components/tip/PortraitGuard'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

afterEach(() => vi.restoreAllMocks())

describe('the tip page turned sideways', () => {
  it('has a message asking for the phone to be rotated back to portrait', () => {
    render(<PortraitGuard />)
    expect(screen.getByRole('status')).toHaveTextContent('Please rotate back to portrait')
  })

  it('asks the browser to lock upright where it allows, and carries on quietly where it does not', () => {
    const lock = vi.fn().mockRejectedValue(new Error('not allowed'))
    Object.defineProperty(window.screen, 'orientation', { value: { lock }, configurable: true })
    render(<PortraitGuard />)
    expect(lock).toHaveBeenCalledWith('portrait')
  })

  it('is hidden by default and shown only on a short landscape screen, so tablets and desktops are not covered', () => {
    const css = readFileSync(join(__dirname, '..', '..', 'index.css'), 'utf8')
    expect(css).toMatch(/\.portrait-guard \{ display: none; \}/)
    expect(css).toMatch(/@media \(orientation: landscape\) and \(max-height: 500px\) \{\s*\.portrait-guard \{\s*display: flex/)
  })
})

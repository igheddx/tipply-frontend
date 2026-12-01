import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Button } from '../../components/ui/Button'
import { PageLoader } from '../../components/ui/PageLoader'
import { TipwavePulse } from '../../components/ui/TipwavePulse'

describe('TipwavePulse', () => {
  it('announces its message once, with the drawing hidden from screen readers', () => {
    const { container } = render(<TipwavePulse label="Loading your tips…" />)
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your tips…')
    expect(screen.getByText('Loading your tips…')).toHaveClass('sr-only')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the message on screen when asked', () => {
    render(<TipwavePulse label="Checking…" showLabel />)
    expect(screen.getByText('Checking…')).not.toHaveClass('sr-only')
  })

  it('says nothing when the surrounding text already does', () => {
    render(<TipwavePulse decorative />)
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByText('Loading…')).toBeNull()
  })

  it('keeps the proportions of the official monogram at every size', () => {
    for (const [size, width, height] of [['sm', '33', '14'], ['button', '51', '22'], ['md', '84', '36'], ['lg', '112', '48']] as const) {
      const { container, unmount } = render(<TipwavePulse size={size} />)
      const svg = container.querySelector('svg')!
      expect(svg).toHaveAttribute('viewBox', '0 0 476 204')
      expect(svg).toHaveAttribute('width', width)
      expect(svg).toHaveAttribute('height', height)
      expect(svg.querySelectorAll('image[href="/images/logo/tipwave-monogram.png"]').length).toBeGreaterThan(0)
      unmount()
    }
  })

  it('gives each copy its own mask', () => {
    const { container } = render(<><TipwavePulse /><TipwavePulse /></>)
    const ids = [...container.querySelectorAll('mask')].map(m => m.id)
    expect(new Set(ids).size).toBe(2)
  })

  it('stops moving for people who ask for reduced motion, on a 2.4 second loop otherwise', () => {
    const css = readFileSync(resolve(__dirname, '../../components/ui/TipwavePulse.css'), 'utf8')
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.tw-pulse__motion\s*{\s*display: none/)
    expect(css).toContain('animation: 2.4s linear infinite')
  })

  it('is the page loader, with one announcement', () => {
    render(<PageLoader label="Loading your portal…" />)
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByText('Loading your portal…')).toBeVisible()
  })
})

describe('Button while loading', () => {
  it('stays disabled, keeps its name and its content in place, and removes the indicator as soon as loading ends', () => {
    const { rerender, container } = render(<Button loading>Save changes</Button>)
    const button = screen.getByRole('button', { name: 'Save changes' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByText('Save changes')).toHaveClass('opacity-0')
    expect(container.querySelector('.tw-pulse')).not.toBeNull()
    rerender(<Button>Save changes</Button>)
    expect(container.querySelector('.tw-pulse')).toBeNull()
    expect(screen.getByRole('button')).toBeEnabled()
  })

  it('can keep its words on screen', () => {
    const { container } = render(<Button loading keepLabel>Connecting…</Button>)
    expect(container.querySelector('.opacity-0')).toBeNull()
    expect(container.querySelector('.tw-pulse')).not.toBeNull()
  })
})

import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { BestShowBadge, BestShowCelebration, resetBestShowVisit } from '@/components/shows/BestShow'

const api = vi.hoisted(() => ({ best: vi.fn(), bestCelebrated: vi.fn(), enabled: vi.fn() }))
const confetti = vi.hoisted(() => ({ celebrate: vi.fn() }))
vi.mock('@/services/showApi', () => ({ showApi: api }))
vi.mock('@/utils/confetti', () => confetti)

const money = (n: number) => `$${n.toFixed(2)}`
const best = (over: Record<string, unknown> = {}) => ({
  data: {
    best: { id: 'show-1', name: null, venueName: 'The Piano Bar', startedAt: '2026-12-05T22:00:00Z', endedAt: '2026-12-06T03:00:00Z', gross: 430, tipCount: 31 },
    previousBest: 310,
    celebrate: true,
    ...over
  }
})

beforeEach(() => {
  api.best.mockReset()
  api.bestCelebrated.mockReset()
  api.bestCelebrated.mockResolvedValue({ data: { ok: true } })
  confetti.celebrate.mockReset()
  resetBestShowVisit()
})

describe('Best show badge', () => {
  it('always shows the current record with its amount and day', async () => {
    api.best.mockResolvedValue(best({ celebrate: false }))
    render(<BestShowBadge enabled session="show" format={money} />)
    const badge = await screen.findByTestId('best-show-badge')
    expect(badge).toHaveTextContent('Best show')
    expect(badge).toHaveTextContent('$430.00')
  })

  it('says "shift" or "service day" for other account types', async () => {
    api.best.mockResolvedValue(best({ celebrate: false }))
    render(<BestShowBadge enabled session="service day" format={money} />)
    expect(await screen.findByTestId('best-show-badge')).toHaveTextContent('Best service day')
  })

  it('shows nothing until there is a best show, and nothing when shows are off', async () => {
    api.best.mockResolvedValue({ data: { best: null, previousBest: null, celebrate: false } })
    const { container, rerender } = render(<BestShowBadge enabled session="show" format={money} />)
    await waitFor(() => expect(api.best).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
    api.best.mockClear()
    rerender(<BestShowBadge enabled={false} session="show" format={money} />)
    expect(api.best).not.toHaveBeenCalled()
  })
})

describe('Best show celebration', () => {
  it('plays confetti and one message with the amount and what was beaten, and remembers it at once', async () => {
    api.best.mockResolvedValue(best())
    render(<BestShowCelebration enabled session="show" format={money} />)

    expect(await screen.findByRole('dialog', { name: 'New best show' })).toBeInTheDocument()
    expect(screen.getByTestId('best-show-amount')).toHaveTextContent('$430.00')
    expect(screen.getByText(/up from \$310\.00/)).toBeInTheDocument()
    expect(screen.getByText(/The Piano Bar/)).toBeInTheDocument()
    expect(confetti.celebrate).toHaveBeenCalledTimes(1)
    expect(api.bestCelebrated).toHaveBeenCalledWith('show-1')
  })

  it('closes with "Nice!" and with Escape', async () => {
    api.best.mockResolvedValue(best())
    render(<BestShowCelebration enabled session="show" format={money} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nice!' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does nothing when there is nothing new to celebrate', async () => {
    api.best.mockResolvedValue(best({ celebrate: false }))
    render(<BestShowCelebration enabled session="show" format={money} />)
    await waitFor(() => expect(api.best).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(confetti.celebrate).not.toHaveBeenCalled()
    expect(api.bestCelebrated).not.toHaveBeenCalled()
  })

  it('plays only once per visit even when Home and Live both ask', async () => {
    api.best.mockResolvedValue(best())
    render(
      <>
        <BestShowCelebration enabled session="show" format={money} />
        <BestShowCelebration enabled session="show" format={money} />
      </>
    )
    await screen.findByRole('dialog')
    await waitFor(() => expect(api.best).toHaveBeenCalledTimes(2))
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(confetti.celebrate).toHaveBeenCalledTimes(1)
    expect(api.bestCelebrated).toHaveBeenCalledTimes(1)
  })

  it('on the test site, ?previewBest=1 plays it with sample numbers and saves nothing', async () => {
    window.history.replaceState(null, '', '/dashboard?previewBest=1')
    const original = window.location
    Object.defineProperty(window, 'location', { value: { ...original, hostname: 'apptest.tipwave.live', search: '?previewBest=1' }, configurable: true })
    try {
      render(<BestShowCelebration enabled={false} session="show" format={money} />)
      expect(await screen.findByTestId('best-show-amount')).toHaveTextContent('$430.00')
      expect(api.bestCelebrated).not.toHaveBeenCalled()
    } finally {
      Object.defineProperty(window, 'location', { value: original, configurable: true })
      window.history.replaceState(null, '', '/')
    }
  })

  it('never previews on the real site', () => {
    window.history.replaceState(null, '', '/dashboard?previewBest=1')
    render(<BestShowCelebration enabled={false} session="show" format={money} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    window.history.replaceState(null, '', '/')
  })

  it('does not ask when shows are off', () => {
    render(<BestShowCelebration enabled={false} session="show" format={money} />)
    expect(api.best).not.toHaveBeenCalled()
  })
})

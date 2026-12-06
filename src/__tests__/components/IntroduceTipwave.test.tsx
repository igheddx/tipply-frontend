import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, afterEach } from 'vitest'
import { IntroduceTipwave } from '@/components/introduce/IntroduceTipwave'
import { SCRIPTS, REMINDERS, PRACTICES, STRIPE_LINE, scriptText } from '@/components/introduce/introduceContent'
import { HomeTab, type HomeData } from '@/components/portal/HomeTab'

vi.mock('recharts', () => ({
  Bar: () => null, BarChart: ({ children }: any) => <div>{children}</div>, CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null
}))

const setClipboard = (writeText?: any) => Object.defineProperty(navigator, 'clipboard', { value: writeText ? { writeText } : undefined, configurable: true })
afterEach(() => setClipboard(undefined))

describe('Introduce Tipwave', () => {
  it('opens on What to say with all three scripts, the requests label, and the between-songs lines', () => {
    render(<IntroduceTipwave hasDevice />)
    expect(screen.getByRole('tab', { name: 'What to say' })).toHaveAttribute('aria-selected', 'true')
    // every word is also in the print version, so each appears twice in the page
    for (const s of SCRIPTS) expect(screen.getAllByText(s.title)).toHaveLength(2)
    expect(screen.getAllByText('For shows with song requests enabled.').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Make these words your own/).length).toBeGreaterThan(0)
    for (const r of REMINDERS) expect(screen.getAllByText(r.text).length).toBeGreaterThan(0)
  })

  it('copies a script and says so', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    setClipboard(write)
    render(<IntroduceTipwave hasDevice />)
    fireEvent.click(screen.getByRole('button', { name: `Copy script: ${SCRIPTS[0].title}` }))
    await waitFor(() => expect(write).toHaveBeenCalledWith(scriptText(SCRIPTS[0], true)))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Copied to the clipboard')
  })

  it('copies each between-songs line on its own', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    setClipboard(write)
    render(<IntroduceTipwave hasDevice />)
    for (const r of REMINDERS) {
      fireEvent.click(screen.getByRole('button', { name: `Copy line: ${r.when}` }))
      await waitFor(() => expect(write).toHaveBeenLastCalledWith(r.text))
    }
    expect(write).toHaveBeenCalledTimes(REMINDERS.length)
  })

  it('says it could not copy when the clipboard is refused, and the text stays on the page', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')))
    document.execCommand = vi.fn().mockReturnValue(false)
    render(<IntroduceTipwave hasDevice />)
    fireEvent.click(screen.getByRole('button', { name: `Copy script: ${SCRIPTS[1].title}` }))
    expect(await screen.findByText('Not copied')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/Could not copy/)
    expect(screen.getAllByText(/See this little light up here/).length).toBeGreaterThan(0)
  })

  it('shows the eight best practices on the second tab', () => {
    render(<IntroduceTipwave hasDevice />)
    fireEvent.click(screen.getByRole('tab', { name: 'Best practices' }))
    expect(PRACTICES).toHaveLength(9)
    for (const p of PRACTICES) expect(screen.getByRole('heading', { name: p.title })).toBeInTheDocument()
  })

  it('warns about the light only when the account has no device', () => {
    const { rerender } = render(<IntroduceTipwave hasDevice />)
    expect(screen.queryByText('These scripts mention the device')).not.toBeInTheDocument()
    rerender(<IntroduceTipwave hasDevice={false} />)
    expect(screen.getByText('These scripts mention the device')).toBeInTheDocument()
  })

  it('makes no promise of money or guaranteed requests', () => {
    const all = [...SCRIPTS.map(s => scriptText(s, true)), ...REMINDERS.map(r => r.text), ...PRACTICES.map(p => p.text)].join(' ')
    expect(all).not.toMatch(/more money|earn more|guaranteed to/i)
  })

  it('has a printable guide with both scripts and practices', () => {
    const { container } = render(<IntroduceTipwave hasDevice />)
    const print = container.querySelector('.print-guide')!
    expect(print.textContent).toContain(scriptText(SCRIPTS[2], true))
    expect(print.textContent).toContain(PRACTICES[8].text)
  })

  it('has a shortcut on Home', () => {
    const go = vi.fn()
    const data: HomeData = {
      firstName: 'Dave', today: { amount: 0, count: 0 }, month: { amount: 0, count: 0, trendPercent: 0, trendDirection: 'up' }, pendingTips: 0, failedTips: 0,
      failedTipsCount: 0, scheduledPayouts: 0, inTransit: 0, available: 0, lifetime: 0, balancesLoading: false, devices: { paused: 0, total: 1 }, weeks: [], nextSteps: []
    }
    render(<HomeTab data={data} formatCurrency={n => `$${n}`} onGoToDevices={() => {}} onGoToTips={() => {}} onGoToIntroduce={go} />)
    fireEvent.click(screen.getByRole('button', { name: /Introduce Tipwave/ }))
    expect(go).toHaveBeenCalled()
  })

  describe('the optional Stripe reassurance', () => {
    it('is the exact sentence, in each of the three scripts, between the QR instruction and the rest', () => {
      expect(STRIPE_LINE).toBe('Payments are securely processed by Stripe.')
      for (const s of SCRIPTS) {
        expect(scriptText(s, true)).toContain(`${s.lead} ${STRIPE_LINE} ${s.rest}`)
        expect(scriptText(s, false)).not.toContain('Stripe')
      }
      expect(scriptText(SCRIPTS[2], true)).toContain('leave a tip. Payments are securely processed by Stripe. When your tip comes through')
    })

    it('can be left out of a copied script, and the other scripts keep it', async () => {
      const write = vi.fn().mockResolvedValue(undefined)
      setClipboard(write)
      render(<IntroduceTipwave hasDevice />)
      const boxes = screen.getAllByRole('checkbox', { name: /Optional: include/ })
      expect(boxes).toHaveLength(3)
      fireEvent.click(boxes[0])
      fireEvent.click(screen.getByRole('button', { name: `Copy script: ${SCRIPTS[0].title}` }))
      await waitFor(() => expect(write).toHaveBeenLastCalledWith(scriptText(SCRIPTS[0], false)))
      fireEvent.click(screen.getByRole('button', { name: `Copy script: ${SCRIPTS[1].title}` }))
      await waitFor(() => expect(write).toHaveBeenLastCalledWith(scriptText(SCRIPTS[1], true)))
    })

    it('follows the choice into the printed guide', () => {
      const { container } = render(<IntroduceTipwave hasDevice />)
      fireEvent.click(screen.getAllByRole('checkbox', { name: /Optional: include/ })[0])
      const print = container.querySelector('.print-guide')!
      expect(print.textContent).toContain(scriptText(SCRIPTS[0], false))
      expect(print.textContent).toContain(scriptText(SCRIPTS[1], true))
      expect(print.textContent).toContain('is optional')
    })

    it('adds the best-practice note and an "Is it secure?" line that covers Tipwave payments only', () => {
      render(<IntroduceTipwave hasDevice />)
      expect(PRACTICES.some(p => p.title === 'Reassure customers when helpful' && /no need to repeat it throughout the show/.test(p.text))).toBe(true)
      expect(screen.getAllByText('Payments through Tipwave are securely processed by Stripe.').length).toBeGreaterThan(0)
      expect(screen.getAllByText(/not separate payments through Venmo or Cash App/).length).toBeGreaterThan(0)
    })

    it('never says Tipwave is secured by Stripe or 100% secure', () => {
      const all = [...SCRIPTS.map(s => scriptText(s, true)), ...REMINDERS.map(r => r.text), ...PRACTICES.map(p => p.text)].join(' ')
      expect(all).not.toMatch(/secured by Stripe|100% secure|guarantees? (the|your|every)/i)
    })
  })
})

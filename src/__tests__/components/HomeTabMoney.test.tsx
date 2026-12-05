import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { vi, describe, it, expect } from 'vitest'
import { HomeTab, type HomeData } from '@/components/portal/HomeTab'

vi.mock('recharts', () => ({
  Bar: () => null, BarChart: ({ children }: any) => <div>{children}</div>, CartesianGrid: () => null,
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>, Tooltip: () => null, XAxis: () => null, YAxis: () => null
}))

const base: HomeData = {
  firstName: 'Dave', today: { amount: 20, count: 2 }, month: { amount: 500, count: 30, trendPercent: 0, trendDirection: 'up' },
  pendingTips: 35, failedTips: 0, failedTipsCount: 0, scheduledPayouts: 487.22, inTransit: 90.94, available: 120, lifetime: 1199, balancesLoading: false,
  devices: { paused: 0, total: 1 }, weeks: [], nextSteps: []
}
const props = (data: Partial<HomeData> = {}) => ({ data: { ...base, ...data }, formatCurrency: (n: number) => `$${n.toFixed(2)}`, onGoToDevices: () => {}, onGoToTips: () => {} })

// the money card is the section whose heading is "Where your money is"
const moneyRows = () => {
  const heading = screen.getByText('Where your money is')
  const section = heading.closest('section') ?? heading.parentElement!.parentElement!
  return within(section as HTMLElement).getAllByRole('listitem').map(r => r.textContent ?? '')
}

describe('HomeTab, where your money is', () => {
  it('shows the three stages of the money in the order it moves', () => {
    render(<HomeTab {...props()} />)
    const rows = moneyRows()

    expect(rows[0]).toContain('Coming from Stripe')
    expect(rows[0]).toContain('$487.22')
    expect(rows[1]).toContain('Ready to pay out')
    expect(rows[1]).toContain('$120.00')
    expect(rows[2]).toContain('On its way to your bank')
    expect(rows[2]).toContain('$90.94')
  })

  it('keeps the rarely needed numbers behind "More details", closed to start with', () => {
    render(<HomeTab {...props()} />)

    expect(screen.queryByText('Tips waiting to be charged')).toBeNull()
    expect(screen.queryByText('All-time tips')).toBeNull()
    expect(screen.getByRole('button', { name: 'More details' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows them when asked, and hides them again', () => {
    render(<HomeTab {...props()} />)

    fireEvent.click(screen.getByRole('button', { name: 'More details' }))
    expect(screen.getByText('Tips waiting to be charged')).toBeInTheDocument()
    expect(screen.getByText('$35.00')).toBeInTheDocument()
    expect(screen.getByText('All-time tips')).toBeInTheDocument()
    expect(screen.getByText('$1199.00')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fewer details' }))
    expect(screen.queryByText('All-time tips')).toBeNull()
  })

  it('shows dots, not zeros, while Stripe is still being asked', () => {
    render(<HomeTab {...props({ balancesLoading: true })} />)
    const rows = moneyRows()

    expect(rows[0]).toContain('…')
    expect(rows[0]).not.toContain('$487.22')
    expect(screen.getByText('Getting the latest from Stripe. This can take a few seconds.')).toBeInTheDocument()
  })

  it('offers an alerts slot on Home when one is given, and the Live button for everyone', () => {
    render(<HomeTab {...props()} alertsSlot={<div>alerts offer</div>} onGoToLive={() => {}} />)
    expect(screen.getByText('alerts offer')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Live' })).toBeInTheDocument()
  })
})

describe('HomeTab, less repeating', () => {
  it('shows "Ready to pay out" once, in the money card', () => {
    render(<HomeTab {...props()} />)
    expect(screen.getAllByText('Ready to pay out')).toHaveLength(1)
  })

  it('shows the device row only when there is no device or one is paused', () => {
    const { rerender } = render(<HomeTab {...props()} />)
    expect(screen.queryByRole('button', { name: 'Manage devices' })).toBeNull()

    rerender(<HomeTab {...props({ devices: { paused: 1, total: 2 } })} />)
    expect(screen.getByRole('button', { name: 'Manage devices' })).toBeInTheDocument()
    expect(screen.getByText('1 paused')).toBeInTheDocument()

    rerender(<HomeTab {...props({ devices: { paused: 0, total: 0 } })} />)
    expect(screen.getByRole('button', { name: 'Add a device' })).toBeInTheDocument()
  })

  it('puts the money card above the weekly chart', () => {
    render(<HomeTab {...props({ weeks: [{ week: 'Nov 24', total: 40 }] as any })} />)
    const money = screen.getByText('Where your money is')
    const weekly = screen.getByText('Tips per week')
    expect(money.compareDocumentPosition(weekly) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('does not repeat "Add a device" when the setup list already offers it', () => {
    const step = { id: 'device', icon: 'device', title: 'Add a Tipwave device (optional)', detail: 'x', actionLabel: 'Add device', onAction: () => {}, done: false } as any
    render(<HomeTab {...props({ devices: { paused: 0, total: 0 }, nextSteps: [step] })} />)
    expect(screen.queryByText('No devices yet')).toBeNull()
    expect(screen.getAllByRole('button', { name: /Add (a )?device/ })).toHaveLength(1)
  })

  it('leaves out the empty weekly chart before the first tip, and shows it once there is one', () => {
    const { rerender } = render(<HomeTab {...props({ weeks: [{ week: 'Nov 24', total: 0 }] as any })} />)
    expect(screen.queryByText('Tips per week')).toBeNull()
    rerender(<HomeTab {...props({ weeks: [{ week: 'Nov 24', total: 5 }] as any })} />)
    expect(screen.getByText('Tips per week')).toBeInTheDocument()
  })
})

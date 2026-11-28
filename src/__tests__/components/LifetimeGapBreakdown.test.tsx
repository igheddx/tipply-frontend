import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LifetimeGapBreakdown } from '../../components/PerformerInsights'

const base = {
  stripeLifetimeVolume: 2369,
  recordedLifetimeGross: 2100,
  recordedLifetimeRefunded: 0,
  recordedLifetimePending: 0,
  recordedLifetimeFailed: 0,
  recordedLifetimeOtherDevices: 0,
} as any

describe('LifetimeGapBreakdown', () => {
  it('shows nothing when the backend did not send the recorded figure', () => {
    const { container } = render(<LifetimeGapBreakdown metrics={{ stripeLifetimeVolume: 5 } as any} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows only the recorded line when Stripe and Tipwave agree', () => {
    render(<LifetimeGapBreakdown metrics={{ ...base, stripeLifetimeVolume: 2100 }} />)
    expect(screen.getByText(/Recorded in Tipwave: \$2100.00/)).toBeInTheDocument()
    expect(screen.queryByText(/accounted for|not matched/)).not.toBeInTheDocument()
  })

  it('names refunded and pending money and says the gap is fully accounted for', () => {
    render(<LifetimeGapBreakdown metrics={{ ...base, recordedLifetimeRefunded: 244, recordedLifetimePending: 25 }} />)
    expect(screen.getByText(/Refunded: \$244.00/)).toBeInTheDocument()
    expect(screen.getByText(/Pending: \$25.00/)).toBeInTheDocument()
    expect(screen.getByText(/difference of \$269.00 is fully accounted for/)).toBeInTheDocument()
  })

  it('shows what is still unmatched when the lines do not add up', () => {
    render(<LifetimeGapBreakdown metrics={{ ...base, recordedLifetimeRefunded: 100 }} />)
    expect(screen.getByText(/\$169.00 charged by Stripe is not matched to any Tipwave tip/)).toBeInTheDocument()
  })

  it('does not count failed tips as explaining the gap, but lists them with the recover hint', () => {
    render(<LifetimeGapBreakdown metrics={{ ...base, recordedLifetimeFailed: 269 }} />)
    expect(screen.getByText(/Marked failed: \$269.00/)).toBeInTheDocument()
    expect(screen.getByText(/\$269.00 charged by Stripe is not matched/)).toBeInTheDocument()
  })

  it('says so when Tipwave has more than Stripe charged', () => {
    render(<LifetimeGapBreakdown metrics={{ ...base, stripeLifetimeVolume: 2000 }} />)
    expect(screen.getByText(/Tipwave has \$100.00 more than Stripe charged/)).toBeInTheDocument()
  })
})

import React from 'react'
import { render, screen } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { FeeBreakdown } from '@/components/shows/FeeBreakdown'
import { ShowCard } from '@/components/shows/ShowCard'
import { ShowsList } from '@/components/shows/ShowsList'
import { AccountTermsProvider } from '@/utils/accountTermsContext'

const api = vi.hoisted(() => ({
  current: vi.fn(), list: vi.fn(), tips: vi.fn(), startNew: vi.fn(), end: vi.fn(), update: vi.fn(), mergeIntoPrevious: vi.fn(), venues: vi.fn(), setWorkers: vi.fn()
}))
vi.mock('@/services/showApi', () => ({ showApi: api }))
const feedback = vi.hoisted(() => ({ toast: vi.fn(), confirm: vi.fn(async () => true) }))
vi.mock('@/components/ui/Feedback', () => ({ useFeedback: () => feedback, FeedbackProvider: ({ children }: any) => children }))

const day = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: null, venueName: null, startedAt: '2026-11-07T21:00:00', endedAt: '2026-11-08T01:20:00', isLive: false,
  tipCount: 12, gross: 100, waitingGross: 0, fees: 3.2, processingFees: 3.2, platformFees: 0, youKeep: 96.8, refundedCount: 0, refundedGross: 0, ...over
})

beforeEach(() => {
  Object.values(api).forEach(f => f.mockReset())
  api.venues.mockResolvedValue({ data: { venues: [] } })
})

describe('FeeBreakdown', () => {
  it('shows the card processing fee on its own line, named, with the platform fee and what is kept', () => {
    render(<FeeBreakdown gross={100} waiting={0} processing={3.2} platform={0} kept={96.8} />)
    expect(screen.getByText(/charged by Stripe, the card processor/)).toBeInTheDocument()
    expect(screen.getByTestId('processing-fee')).toHaveTextContent('−$3.20')
    expect(screen.getByTestId('platform-fee')).toHaveTextContent('$0.00')
    expect(screen.getByText('Your team keeps')).toBeInTheDocument()
    expect(screen.getByText('$96.80')).toBeInTheDocument()
  })

  it('takes tips not charged yet out of the charged total and says so', () => {
    render(<FeeBreakdown gross={120} waiting={20} processing={3.2} platform={0} kept={96.8} />)
    expect(screen.getByText('$100.00')).toBeInTheDocument()
    expect(screen.getByText(/\$20\.00 is waiting to be charged/)).toBeInTheDocument()
  })

  it('shows a platform fee as a deduction when there is one', () => {
    render(<FeeBreakdown gross={100} waiting={0} processing={3.2} platform={7} kept={89.8} />)
    expect(screen.getByTestId('platform-fee')).toHaveTextContent('−$7.00')
  })
})

describe('a provisional fee', () => {
  it('says the final card processing fee is pending until Stripe settles it', () => {
    render(<FeeBreakdown gross={100} waiting={0} processing={3.2} platform={0} kept={96.8} final={false} />)
    expect(screen.getByTestId('fee-pending')).toHaveTextContent(/Final card processing fee pending/)
  })
  it('says nothing about pending when the fee is final', () => {
    render(<FeeBreakdown gross={100} waiting={0} processing={3.2} platform={0} kept={96.8} />)
    expect(screen.queryByTestId('fee-pending')).toBeNull()
  })
  it('the service days list marks a day whose fee is not final', async () => {
    api.list.mockResolvedValue({ data: { shows: [day({ feesFinal: false })], total: 1, page: 1, pageSize: 20 } })
    render(<AccountTermsProvider collectingFor="team"><ShowsList /></AccountTermsProvider>)
    expect(await screen.findByTestId('list-fees')).toHaveTextContent('Card processing fee pending')
  })
})

describe('service day views for a business', () => {
  it('the card shows the breakdown', async () => {
    api.current.mockResolvedValue({ data: { show: day() } })
    render(<AccountTermsProvider collectingFor="team"><ShowCard /></AccountTermsProvider>)
    expect(await screen.findByTestId('fee-breakdown')).toBeInTheDocument()
    expect(screen.getByTestId('processing-fee')).toHaveTextContent('−$3.20')
  })

  it('a performer’s card keeps its single line and has no breakdown', async () => {
    api.current.mockResolvedValue({ data: { show: day() } })
    render(<ShowCard />)
    await screen.findByTestId('show-total')
    expect(screen.queryByTestId('fee-breakdown')).toBeNull()
  })

  it('every service day in the list shows its processing fee', async () => {
    api.list.mockResolvedValue({ data: { shows: [day()], total: 1, page: 1, pageSize: 20 } })
    render(<AccountTermsProvider collectingFor="team"><ShowsList /></AccountTermsProvider>)
    expect(await screen.findByTestId('list-fees')).toHaveTextContent('Card processing fee −$3.20 · Tipwave fee $0.00 · keeps $96.80')
  })
})

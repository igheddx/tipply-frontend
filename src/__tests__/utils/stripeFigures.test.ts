import { describe, it, expect, vi, beforeEach } from 'vitest'

const api = vi.hoisted(() => ({ getDashboardMetrics: vi.fn() }))
vi.mock('@/services/api', () => ({ default: api }))
vi.mock('../../services/api', () => ({ default: api }))

vi.mock('@/utils/logger', () => ({ default: { log: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../../utils/logger', () => ({ default: { log: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

import { loadStripeFigures, type StripeFigureFields } from '@/utils/stripeFigures'

type M = StripeFigureFields & { todaysTips: number }
const start: M = { todaysTips: 12, totalEarnings: 0, pendingPayouts: 0, stripeAvailableBalance: 0, stripeFuturePayouts: 0, stripeInTransit: 0, stripeLifetimeVolume: 0 }

const harness = () => {
  let state: M | null = { ...start }
  const loading: boolean[] = []
  const setMetrics = (fn: any) => { state = typeof fn === 'function' ? fn(state) : fn }
  return { get: () => state, loading, setMetrics, setLoading: (v: boolean) => loading.push(v) }
}

describe('loadStripeFigures', () => {
  beforeEach(() => api.getDashboardMetrics.mockReset())

  it('asks for the quick balances first, then the full figures', async () => {
    api.getDashboardMetrics.mockResolvedValue({ data: {} })
    const h = harness()
    await loadStripeFigures('p1', h.setMetrics as any, h.setLoading)
    expect(api.getDashboardMetrics).toHaveBeenNthCalledWith(1, 'p1', { skipStripe: false, skipLifetime: true })
    expect(api.getDashboardMetrics).toHaveBeenNthCalledWith(2, 'p1', { skipStripe: false })
  })

  it('shows the balances as soon as the quick call answers, even while the lifetime total is still being read', async () => {
    let finishLifetime: (v: unknown) => void = () => {}
    api.getDashboardMetrics
      .mockResolvedValueOnce({ data: { stripeAvailableBalance: 100, stripeFuturePayouts: 40, stripeInTransit: 7, stripeReadyToPayOut: 60, totalEarnings: 140, pendingPayouts: 40, stripeLifetimeVolume: 0 } })
      .mockReturnValueOnce(new Promise(r => { finishLifetime = r }))
    const h = harness()
    const done = loadStripeFigures('p1', h.setMetrics as any, h.setLoading)
    await vi.waitFor(() => expect(h.loading).toEqual([true, false]))
    expect(h.get()).toMatchObject({ stripeAvailableBalance: 100, stripeFuturePayouts: 40, stripeInTransit: 7, stripeReadyToPayOut: 60, totalEarnings: 140, todaysTips: 12, stripeLifetimeVolume: 0 })
    finishLifetime({ data: { stripeLifetimeVolume: 5400, stripeAvailableBalance: 999 } })
    await done
    // Only the lifetime total comes from the slow call; the balances stay as the quick call set them
    expect(h.get()).toMatchObject({ stripeLifetimeVolume: 5400, stripeAvailableBalance: 100 })
  })

  it('a failing quick call stops the loading line and leaves what was there', async () => {
    api.getDashboardMetrics.mockRejectedValueOnce(new Error('network')).mockRejectedValueOnce(new Error('network'))
    const h = harness()
    await loadStripeFigures('p1', h.setMetrics as any, h.setLoading)
    expect(h.loading).toEqual([true, false])
    expect(h.get()).toEqual(start)
  })

  it('a failing lifetime call keeps the balances that already arrived', async () => {
    api.getDashboardMetrics
      .mockResolvedValueOnce({ data: { stripeAvailableBalance: 100, stripeFuturePayouts: 40, stripeInTransit: 7, totalEarnings: 140, pendingPayouts: 40 } })
      .mockRejectedValueOnce(new Error('slow'))
    const h = harness()
    await loadStripeFigures('p1', h.setMetrics as any, h.setLoading)
    expect(h.get()).toMatchObject({ stripeAvailableBalance: 100, stripeLifetimeVolume: 0 })
  })
})

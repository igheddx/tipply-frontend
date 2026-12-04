import type { Dispatch, SetStateAction } from 'react'
import apiService from '../services/api'
import logger from './logger'

/** The Stripe fields of the dashboard metrics */
export interface StripeFigureFields {
  totalEarnings: number
  pendingPayouts: number
  stripeAvailableBalance: number
  stripeReadyToPayOut?: number
  stripeFuturePayouts: number
  stripeInTransit: number
  stripeLifetimeVolume: number
}

/**
 * The Stripe amounts on Home, in two steps so the important ones are not held up by the slow one:
 * 1. the balances (about a second): what is coming, what is ready to pay out, what is on its way to the bank;
 * 2. the lifetime total, which reads every charge ever made and can take 10 to 20 seconds. It only fills in "More details".
 * Both run in the background and nothing else waits for them. A failure leaves what the page already shows.
 */
export async function loadStripeFigures<T extends StripeFigureFields>(
  profileId: string,
  setMetrics: Dispatch<SetStateAction<T | null>>,
  setLoading: (loading: boolean) => void
): Promise<void> {
  setLoading(true)
  try {
    const quick = await apiService.getDashboardMetrics(profileId, { skipStripe: false, skipLifetime: true })
    const q = quick.data
    if (q) {
      setMetrics(prev =>
        prev
          ? {
              ...prev,
              stripeAvailableBalance: q.stripeAvailableBalance ?? prev.stripeAvailableBalance,
              stripeReadyToPayOut: q.stripeReadyToPayOut ?? prev.stripeReadyToPayOut,
              stripeFuturePayouts: q.stripeFuturePayouts ?? prev.stripeFuturePayouts,
              stripeInTransit: q.stripeInTransit ?? prev.stripeInTransit,
              totalEarnings: q.totalEarnings ?? prev.totalEarnings,
              pendingPayouts: q.pendingPayouts ?? prev.pendingPayouts
            }
          : q
      )
    }
  } catch (e) {
    logger.warn('Skipping Stripe balances due to error:', e)
  } finally {
    setLoading(false)
  }
  try {
    const full = await apiService.getDashboardMetrics(profileId, { skipStripe: false })
    if (full.data) {
      setMetrics(prev => (prev ? { ...prev, stripeLifetimeVolume: full.data.stripeLifetimeVolume ?? prev.stripeLifetimeVolume } : full.data))
    }
  } catch (e) {
    logger.warn('Skipping the lifetime total due to error:', e)
  }
}

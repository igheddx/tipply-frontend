import { describe, it, expect, vi } from 'vitest'
import { payoutStateFromStatus, startStripeSetup } from '@/utils/stripeSetup'

describe('payoutStateFromStatus', () => {
  it('is verified only when Stripe can charge and pay out', () => {
    expect(payoutStateFromStatus({ IsEnabled: true, ChargesEnabled: true, PayoutsEnabled: true })).toBe('verified')
    expect(payoutStateFromStatus({ IsEnabled: true, ChargesEnabled: true, PayoutsEnabled: false })).toBe('pending')
    expect(payoutStateFromStatus({ IsEnabled: true, ChargesEnabled: false, PayoutsEnabled: false })).toBe('pending')
  })
  it('accepts an explicit verified status and treats a missing answer as pending', () => {
    expect(payoutStateFromStatus({ VerificationStatus: 'Verified' })).toBe('verified')
    expect(payoutStateFromStatus(null)).toBe('pending')
  })
})

describe('startStripeSetup', () => {
  it('continues verification for an account that exists, and goes straight to Stripe', async () => {
    const post = vi.fn(async () => ({ data: { onboardingUrl: 'https://connect.stripe.com/setup/abc' } }))
    const go = vi.fn()
    expect(await startStripeSetup({ post }, true, go)).toBeNull()
    expect(post).toHaveBeenCalledWith('/api/stripe/profile-verification-link', {})
    expect(go).toHaveBeenCalledWith('https://connect.stripe.com/setup/abc')
  })

  it('starts payout set-up for an account that does not exist yet', async () => {
    const post = vi.fn(async () => ({ data: { onboardingUrl: 'https://connect.stripe.com/setup/new' } }))
    const go = vi.fn()
    await startStripeSetup({ post }, false, go)
    expect(post).toHaveBeenCalledWith('/api/stripe/profile-onboarding-link', {})
    expect(go).toHaveBeenCalledWith('https://connect.stripe.com/setup/new')
  })

  it('says what went wrong and goes nowhere when Stripe gives no page', async () => {
    const go = vi.fn()
    expect(await startStripeSetup({ post: async () => ({ error: 'Not allowed' }) }, true, go)).toBe('Not allowed')
    expect(await startStripeSetup({ post: async () => ({ data: {} }) }, true, go)).toMatch(/did not give us a page/)
    expect(await startStripeSetup({ post: async () => { throw new Error('network') } }, true, go)).toMatch(/could not open Stripe/)
    expect(go).not.toHaveBeenCalled()
  })
})

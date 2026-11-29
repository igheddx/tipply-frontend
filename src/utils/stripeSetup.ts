/**
 * Straight to Stripe. Setting up payouts used to take four taps (Profile, the Payouts tab, then a button); every "finish set-up" button now
 * opens Stripe's own page directly: "Set up payouts" for a new account, "Continue with Stripe" to pick up where verification stopped.
 */
export type PayoutState = 'unknown' | 'not_started' | 'pending' | 'verified'

/** Stripe's status for the signed-in account: verified only when it can take charges AND pay out; anything else with an account is pending. */
export function payoutStateFromStatus(status: any): PayoutState {
  if (!status) return 'pending'
  const verified = status.IsEnabled && status.ChargesEnabled && status.PayoutsEnabled
  if (verified || String(status.VerificationStatus ?? status.verificationStatus ?? '').toLowerCase() === 'verified') return 'verified'
  return 'pending'
}

interface ApiLike {
  post: (endpoint: string, data?: unknown) => Promise<{ data?: any; error?: string }>
}

/** A full-page jump, so Stripe's page (and its captcha) is not framed inside the app. */
const goToStripe = (url: string) => {
  const target: Window = window.top ?? window
  target.location.href = url
}

/**
 * Opens Stripe's page for this account. Returns an error message to show, or null once the browser is on its way to Stripe.
 * An account that already exists continues its verification; one that does not starts payout set-up.
 */
export async function startStripeSetup(api: ApiLike, hasAccount: boolean, go: (url: string) => void = goToStripe): Promise<string | null> {
  try {
    const res = await api.post(hasAccount ? '/api/stripe/profile-verification-link' : '/api/stripe/profile-onboarding-link', {})
    if (res.error) return res.error
    const url = res.data?.onboardingUrl
    if (!url) return 'Stripe did not give us a page to open. Please try again in a moment.'
    go(url)
    return null
  } catch {
    return 'We could not open Stripe. Please try again in a moment.'
  }
}

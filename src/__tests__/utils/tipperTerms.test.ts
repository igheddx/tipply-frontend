import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TIPPER_TERMS_VERSION, markTipperTermsSeen, seenTipperTermsVersion, tipperPrivacyUrl, tipperTermsUrl } from '@/utils/tipperTerms'

// The test setup replaces localStorage with plain mock functions, so a small working store stands in for it here
describe('tipper terms helpers', () => {
  let store: Record<string, string>
  beforeEach(() => {
    store = {}
    localStorage.getItem = vi.fn((k: string) => (k in store ? store[k] : null))
    localStorage.setItem = vi.fn((k: string, v: string) => { store[k] = v })
  })

  it('remembers which version this phone was shown', () => {
    expect(seenTipperTermsVersion()).toBeNull()
    markTipperTermsSeen()
    expect(seenTipperTermsVersion()).toBe(TIPPER_TERMS_VERSION)
    markTipperTermsSeen('0.9')
    expect(seenTipperTermsVersion()).toBe('0.9')
  })

  it('does not break when the phone will not store anything', () => {
    localStorage.getItem = vi.fn(() => { throw new Error('blocked') })
    localStorage.setItem = vi.fn(() => { throw new Error('blocked') })
    expect(seenTipperTermsVersion()).toBeNull()
    expect(() => markTipperTermsSeen()).not.toThrow()
  })

  it('links to the pages on the website', () => {
    expect(tipperTermsUrl()).toBe('https://www.tipwave.live/tipper-terms.html')
    expect(tipperPrivacyUrl()).toBe('https://www.tipwave.live/tipper-privacy.html')
  })
})

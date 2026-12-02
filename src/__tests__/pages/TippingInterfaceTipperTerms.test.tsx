import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'

const toastMock = vi.hoisted(() => ({ message: vi.fn(), error: vi.fn(), success: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMock, Toaster: () => null }))
vi.mock('@/utils/deviceId', async () => {
  const actual: any = await vi.importActual('@/utils/deviceId')
  return { ...actual, initDeviceId: async () => 'visitor-1' }
})
vi.mock('@stripe/stripe-js', () => ({ loadStripe: async () => null }))
vi.mock('@stripe/react-stripe-js', () => ({ Elements: ({ children }: any) => <div>{children}</div>, useStripe: () => null, useElements: () => null, CardElement: () => null, PaymentElement: () => null }))
vi.mock('@/components/PaymentSetupModal', () => ({ default: () => null }))

import TippingInterface from '@/pages/TippingInterface'

const device = { id: 'd1', uuid: 'dev-1', ownerFirstName: 'Dave', ownerLastName: 'L', stageName: 'Dave', isStripeVerified: true, isKycVerified: true, tipAmounts: [2, 5, 10, 20, 50, 100], isAllowSongRequest: false, songCount: 0 }
let hasCard = false
let store: Record<string, string> = {}

beforeEach(() => {
  toastMock.message.mockReset()
  hasCard = false
  store = {}
  localStorage.getItem = vi.fn((k: string) => (k in store ? store[k] : null))
  localStorage.setItem = vi.fn((k: string, v: string) => { store[k] = v })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const u = String(url)
    const body = u.includes('/public')
      ? device
      : u.includes('check-payment-methods')
        ? hasCard ? { hasPaymentMethods: true, cardBrand: 'visa', cardLast4: '4242' } : { hasPaymentMethods: false }
        : u.includes('user-total') ? { totalAmount: 0 } : u.includes('refund-notices') ? { notices: [], totalAmount: 0 } : {}
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body), headers: new Headers() } as any
  }))
  Object.defineProperty(window, 'matchMedia', { value: () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }), configurable: true })
  Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true })
  Object.defineProperty(window.navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148', configurable: true })
})

const open = () =>
  render(<MemoryRouter initialEntries={['/tip/dev-1']}><Routes><Route path="/tip/:deviceId" element={<TippingInterface />} /></Routes></MemoryRouter>)

describe('the Tipper Terms note for people who already have a saved card', () => {
  it('shows once, in passing, with a link, and never blocks a tip', async () => {
    hasCard = true
    open()
    await waitFor(() => expect(toastMock.message).toHaveBeenCalledTimes(1))
    const [title, options] = toastMock.message.mock.calls[0]
    expect(title).toBe('Tipper Terms')
    expect(options.description).toContain('Tipper Terms and Privacy Notice')
    expect(options.action.label).toBe('Read')
    expect(localStorage.setItem).toHaveBeenCalledWith('tipper_terms_seen', '1.0')
    // The amount buttons are there and usable at the same time
    expect(await screen.findByRole('button', { name: 'Tip $5' })).toBeEnabled()
  })

  it('does not show again once this phone has seen this version', async () => {
    hasCard = true
    store.tipper_terms_seen = '1.0'
    open()
    await screen.findByRole('button', { name: 'Tip $5' })
    await waitFor(() => expect(screen.getByText(/Dave/)).toBeInTheDocument())
    expect(toastMock.message).not.toHaveBeenCalled()
  })

  it('shows again for a newer version', async () => {
    hasCard = true
    store.tipper_terms_seen = '0.9'
    open()
    await waitFor(() => expect(toastMock.message).toHaveBeenCalledTimes(1))
  })

  it('a first-time tipper gets no note: they see the sentence on the card sheet instead', async () => {
    hasCard = false
    open()
    await screen.findByRole('button', { name: 'Tip $5' })
    expect(await screen.findByText(/No card yet/)).toBeInTheDocument()
    expect(toastMock.message).not.toHaveBeenCalled()
  })
})

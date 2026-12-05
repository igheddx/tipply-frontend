import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'

vi.mock('@/utils/config', () => ({ getApiBaseUrl: () => 'http://api.test', API_BASE_URL: 'http://api.test' }))
vi.mock('../../utils/config', () => ({ getApiBaseUrl: () => 'http://api.test', API_BASE_URL: 'http://api.test' }))

const stripeMock = vi.hoisted(() => ({
  confirmCardSetup: vi.fn(),
  paymentRequest: vi.fn((_config: unknown) => ({ canMakePayment: async () => null, on: () => {} }))
}))
vi.mock('@stripe/stripe-js', () => ({ loadStripe: async () => ({ ...stripeMock }) }))
vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  CardElement: () => <div data-testid="card-element" />,
  useStripe: () => stripeMock,
  useElements: () => ({ getElement: () => ({}) })
}))

import PaymentSetupModal from '@/components/PaymentSetupModal'

const open = (over: Partial<React.ComponentProps<typeof PaymentSetupModal>> = {}) =>
  render(
    <PaymentSetupModal isOpen onClose={vi.fn()} onComplete={vi.fn()} deviceUuid="d1" userId="u1" performerStageName="Dave Lovette" {...over} />
  )

const answer = (setup: { ok: boolean; status?: number; text?: string; json?: unknown }) => {
  global.fetch = vi.fn(async (url: string) => {
    if (String(url).includes('publishable-key')) return { ok: true, json: async () => ({ publishableKey: 'pk_test_x' }) } as Response
    return { ok: setup.ok, status: setup.status ?? 200, text: async () => setup.text ?? '', json: async () => setup.json ?? {} } as Response
  }) as unknown as typeof fetch
}

describe('PaymentSetupModal: the first thing a new tipper sees', () => {
  beforeEach(() => {
    answer({ ok: true, json: { clientSecret: 'cs_x' } })
  })

  it('says up front that nothing is charged now and what happens next', async () => {
    open()
    expect(await screen.findByText(/Add your card once\. Adding it doesn't charge it\./)).toBeInTheDocument()
    expect(screen.getByText(/one tap on an amount sends your tip, charged to this card\./i)).toBeInTheDocument()
  })

  it('when a tip was tapped, says that exact tip is sent as soon as the card is saved', async () => {
    open({ tipAmount: 5 })
    expect(await screen.findByText("Your $5 tip is sent as soon as it's added, and charged to this card.")).toBeInTheDocument()
    expect(screen.queryByText(/one tap on an amount sends your tip/i)).toBeNull()
  })

  it('the wallet sheet says what saving is for, shows $0 because nothing is charged, and never the old dash wording', async () => {
    stripeMock.paymentRequest.mockClear()
    open({ tipAmount: 5 })
    await screen.findByText(/Add your card once/)
    await waitFor(() => expect(stripeMock.paymentRequest).toHaveBeenCalled())
    const config = stripeMock.paymentRequest.mock.calls[0][0] as { total: { label: string; amount: number } }
    expect(config.total.label).toBe('Add your card to send a $5 tip')
    expect(config.total.amount).toBe(0)
  })

  it('without a held tip, the wallet sheet names the performer', async () => {
    stripeMock.paymentRequest.mockClear()
    open()
    await waitFor(() => expect(stripeMock.paymentRequest).toHaveBeenCalled())
    const config = stripeMock.paymentRequest.mock.calls[0][0] as { total: { label: string } }
    expect(config.total.label).toBe('Add your card to tip Dave Lovette')
  })

  it('uses friendly words: the card option is not called paying, and leaving is "Not now"', async () => {
    open()
    expect(await screen.findByRole('button', { name: 'Use a card' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Not now' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pay with card/i })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })

  it('explains why it is safe, in plain words and above the fold of small print', async () => {
    open()
    expect(await screen.findByText('Tipwave doesn\'t store your card')).toBeInTheDocument()
    expect(screen.getByText(/Tipwave never sees your card number/)).toBeInTheDocument()
  })

  it('never suggests that Tipwave keeps the card', async () => {
    const { container } = open()
    await screen.findByText(/Tipwave never sees your card number/)
    expect(container.textContent).not.toMatch(/sav(e|ed|ing)/i)
  })

  it.each(['service', 'team'])('does not talk about a stage for a %s account', async collectingFor => {
    open({ collectingFor })
    expect(await screen.findByText("You're about to light up their day")).toBeInTheDocument()
    expect(screen.queryByText(/stage/i)).toBeNull()
  })

  it('falls back to the performer’s initial when the photo cannot load', async () => {
    const { container } = open({ performerPhotoUrl: 'https://example.com/missing.jpg' })
    await screen.findByText(/You're about to light up their stage/)
    const photo = () => container.querySelector('img.rounded-full') as HTMLImageElement | null
    expect(photo()).not.toBeNull()
    fireEvent.error(photo() as HTMLImageElement)
    expect(photo()).toBeNull()
    expect(screen.getByText('D')).toBeInTheDocument()
  })

  it('"Not now" closes it', async () => {
    const onClose = vi.fn()
    open({ onClose })
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('Escape closes it, like "Not now"', async () => {
    const onClose = vi.fn()
    open({ onClose })
    await screen.findByRole('button', { name: 'Not now' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('on a phone with no wallet, "Use a card" is the filled main button', async () => {
    open()
    const button = await screen.findByRole('button', { name: 'Use a card' })
    await waitFor(() => expect(button.className).toContain('bg-brand-700'))
  })

  it('when the sheet is card-only, "Use a card" is the filled main button right away', async () => {
    open({ walletMode: 'card' })
    expect((await screen.findByRole('button', { name: 'Use a card' })).className).toContain('bg-brand-700')
  })

  it('when the server fails, shows a calm message that nothing was charged, never the server text', async () => {
    answer({ ok: false, status: 500, text: 'System.NullReferenceException at Tipply.Api internal stack' })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Use a card' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add my card' }))
    const alert = await screen.findByText(/Nothing was charged/)
    expect(alert.textContent).not.toMatch(/500|NullReference|Server error|stack/i)
  })

  it('when the network fails, says so calmly and that nothing was charged', async () => {
    global.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('publishable-key')) return { ok: true, json: async () => ({ publishableKey: 'pk_test_x' }) } as Response
      throw new Error('socket hang up')
    }) as unknown as typeof fetch
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Use a card' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add my card' }))
    const alert = await screen.findByText(/Nothing was charged/)
    expect(alert.textContent).not.toMatch(/socket|hang up|Network error/i)
  })

  it('shows nothing when closed', () => {
    const { container } = open({ isOpen: false })
    expect(container).toBeEmptyDOMElement()
  })
})

// The admin phones report needs to know who could have paid with Apple Pay or Google Pay: the save-payment request says whether the phone could
describe('PaymentSetupModal: telling the server whether a wallet was available', () => {
  const defaultPaymentRequest = (_config: unknown) => ({ canMakePayment: async () => null, on: () => {} })
  const withWallet = () =>
    stripeMock.paymentRequest.mockImplementation(() => ({ canMakePayment: async () => ({ applePay: true }), on: () => {}, update: () => {}, show: () => {} }) as never)

  /** Every request made to save the payment, as the body the server would receive */
  const savedBodies = () =>
    (global.fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls
      .filter(([url]) => String(url).includes('store-payment-info'))
      .map(([, init]) => JSON.parse(String(init?.body)))

  beforeEach(() => {
    stripeMock.confirmCardSetup.mockReset()
    stripeMock.confirmCardSetup.mockResolvedValue({ setupIntent: { payment_method: 'pm_test_1' } })
    stripeMock.paymentRequest.mockImplementation(defaultPaymentRequest as never)
    global.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('publishable-key')) return { ok: true, json: async () => ({ publishableKey: 'pk_test_x' }) } as Response
      return { ok: true, status: 200, text: async () => '{"success":true}', json: async () => ({ clientSecret: 'cs_x', customerId: 'cus_x' }) } as Response
    }) as unknown as typeof fetch
  })
  afterEach(() => {
    stripeMock.paymentRequest.mockImplementation(defaultPaymentRequest as never)
  })

  const saveTypedCard = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Use a card' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add my card' }))
    await waitFor(() => expect(savedBodies().length).toBeGreaterThan(0))
    return savedBodies()[0]
  }

  it('says no wallet was available when the phone cannot pay with one', async () => {
    open()
    const body = await saveTypedCard()
    expect(body.walletAvailable).toBe(false)
    expect(body.isPayWallet).not.toBe(true)
  })

  it('says a wallet was available when someone typed a card although their phone could have paid with one', async () => {
    withWallet()
    open()
    await waitFor(() => expect(stripeMock.paymentRequest).toHaveBeenCalled())
    await new Promise(r => setTimeout(r, 50)) // let the wallet check finish
    const body = await saveTypedCard()
    expect(body.walletAvailable).toBe(true)
    expect(body.isPayWallet).not.toBe(true) // they typed a card: that is the point of the number
  })

  it('leaves it out when the wallet check never ran (card-only sheet), instead of claiming no wallet', async () => {
    open({ walletMode: 'card' })
    const body = await saveTypedCard()
    expect('walletAvailable' in body).toBe(false)
  })
})

describe('PaymentSetupModal: the Tipper Terms sentence', () => {
  const savedBodies = () =>
    (global.fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls
      .filter(([url]) => String(url).includes('store-payment-info'))
      .map(([, init]) => JSON.parse(String(init?.body)))

  beforeEach(() => {
    localStorage.setItem = vi.fn()
    stripeMock.confirmCardSetup.mockReset()
    stripeMock.confirmCardSetup.mockResolvedValue({ setupIntent: { payment_method: 'pm_test_1' } })
    global.fetch = vi.fn(async (url: string) => {
      if (String(url).includes('publishable-key')) return { ok: true, json: async () => ({ publishableKey: 'pk_test_x' }) } as Response
      return { ok: true, status: 200, text: async () => '{"success":true}', json: async () => ({ clientSecret: 'cs_x', customerId: 'cus_x' }) } as Response
    }) as unknown as typeof fetch
  })

  it('sits on the sheet in plain words, with links, and says when each kind of tip is charged', async () => {
    open()
    const sentence = await screen.findByTestId('tipper-terms-sentence')
    expect(sentence).toHaveTextContent('By adding a card or paying with Apple Pay or Google Pay, you agree to the Tipwave Tipper Terms and Privacy Notice')
    expect(sentence).toHaveTextContent('allow Tipwave to charge your tips to it')
    expect(sentence).toHaveTextContent('Apple Pay and Google Pay tips are charged right away')
    expect(sentence).toHaveTextContent('Tips paid with a card you typed in are charged within about an hour')
    const links = Array.from(sentence.querySelectorAll('a')).map(a => [a.textContent, a.getAttribute('href'), a.getAttribute('target')])
    expect(links).toEqual([
      ['Tipper Terms', expect.stringMatching(/\/tipper-terms\.html$/), '_blank'],
      ['Privacy Notice', expect.stringMatching(/\/tipper-privacy\.html$/), '_blank']
    ])
  })

  it('is not a box to tick: nothing stands between the person and the button', async () => {
    open()
    await screen.findByTestId('tipper-terms-sentence')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('sends the version with the saved card, and remembers on this phone that it was shown', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Use a card' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add my card' }))
    await waitFor(() => expect(savedBodies().length).toBeGreaterThan(0))
    expect(savedBodies()[0].acceptedTermsVersion).toBe('1.0')
    await waitFor(() => expect(localStorage.setItem).toHaveBeenCalledWith('tipper_terms_seen', '1.0'))
  })
})

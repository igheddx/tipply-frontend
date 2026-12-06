import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { DisplayQrCode } from '@/components/introduce/DisplayQrCode'
import { TipLinkCard } from '@/components/TipLinkCard'

const qr = vi.hoisted(() => ({ fetchQrPng: vi.fn() }))
const card = vi.hoisted(() => ({ renderQrCard: vi.fn(), cardToPng: vi.fn() }))
vi.mock('@/utils/qrImage', () => qr)
vi.mock('@/utils/qrCard', () => card)

beforeEach(() => {
  qr.fetchQrPng.mockReset()
  qr.fetchQrPng.mockResolvedValue(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }))
  card.renderQrCard.mockReset()
  card.renderQrCard.mockResolvedValue({})
  card.cardToPng.mockReset()
  card.cardToPng.mockResolvedValue(new Blob(['card'], { type: 'image/png' }))
  ;(globalThis as any).createImageBitmap = vi.fn(async () => ({ width: 10, height: 10 }))
  URL.createObjectURL = vi.fn(() => 'blob:qr')
  URL.revokeObjectURL = vi.fn()
})

const preview = async () => within(await screen.findByTestId('sign-preview'))
const base = { name: 'Blue Door Coffee', tipLinkId: 'abc-123', tipLinkUrl: 'https://app.test/tip/abc-123', onOpenCard: vi.fn() }

describe('Display your Tipwave QR code', () => {
  it('fetches the account\'s own existing QR code and shows it on the Tipwave card, with the name', async () => {
    render(<DisplayQrCode kind="team" hasDevice={false} {...base} />)
    const img = await screen.findByTestId('sign-preview')
    expect(img).toHaveAttribute('alt', 'Tipwave QR card for Blue Door Coffee')
    expect(img).toHaveAttribute('src', 'blob:qr')
    expect(qr.fetchQrPng).toHaveBeenCalledWith('abc-123')
    expect(card.renderQrCard).toHaveBeenCalledWith(expect.anything(), 'Blue Door Coffee', 'card', 'team')
  })

  it('an individual\'s card is made for a service pro, not a team', async () => {
    render(<DisplayQrCode kind="service" hasDevice={false} {...base} name="Maya" />)
    await preview()
    expect(card.renderQrCard).toHaveBeenCalledWith(expect.anything(), 'Maya', 'card', 'service')
  })

  it('says who receives the tip from how the account is set up, and never claims fees or 100%', async () => {
    const { rerender } = render(<DisplayQrCode kind="team" hasDevice={false} {...base} />)
    expect(screen.getByText(/set up to collect tips for a business or team/)).toBeInTheDocument()
    rerender(<DisplayQrCode kind="service" hasDevice={false} {...base} name="Maya" />)
    expect(screen.getByText(/collect tips for you as one person/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\bfees?\b|100% (of|goes)|keep all/i)
  })

  it('answers "Is it secure?" and says it covers Tipwave payments only', () => {
    render(<DisplayQrCode kind="team" hasDevice={false} {...base} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Placement & best practices' }))
    expect(screen.getByText('Is it secure?')).toBeInTheDocument()
    expect(screen.getByText('Payments through Tipwave are securely processed by Stripe.')).toBeInTheDocument()
    expect(screen.getByText(/not separate payments through Venmo or Cash App/)).toBeInTheDocument()
  })

  it('app-only accounts get no mention of a light anywhere', async () => {
    const { container } = render(<DisplayQrCode kind="team" hasDevice={false} {...base} />)
    await preview()
    fireEvent.click(screen.getByRole('tab', { name: 'Placement & best practices' }))
    expect(screen.getByText(/That’s our Tipwave QR code/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/light|device/i)
  })

  it('device accounts get the light line, the device placement advice, and the device answer', async () => {
    render(<DisplayQrCode kind="team" hasDevice {...base} />)
    await preview()
    fireEvent.click(screen.getByRole('tab', { name: 'Placement & best practices' }))
    expect(screen.getByRole('heading', { name: 'Keep the device visible and secure' })).toBeInTheDocument()
    expect(screen.getByText(/the device lights up when it comes through/)).toBeInTheDocument()
    expect(screen.getByText(/Test the light/)).toBeInTheDocument()
  })

  it('has the seven placement points for a device account and six without one, and promises nothing about waterproofing', () => {
    const { unmount } = render(<DisplayQrCode kind="team" hasDevice {...base} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Placement & best practices' }))
    expect(screen.getAllByRole('heading', { level: 2 }).filter(h => !/If a customer asks/.test(h.textContent ?? ''))).toHaveLength(7)
    expect(document.body.textContent).not.toMatch(/waterproof|100%/i)
    unmount()
    render(<DisplayQrCode kind="team" hasDevice={false} {...base} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Placement & best practices' }))
    expect(screen.getAllByRole('heading', { level: 2 }).filter(h => !/If a customer asks/.test(h.textContent ?? ''))).toHaveLength(6)
  })

  it('prints the sign with the QR code and offers the existing card download', async () => {
    const open = vi.fn()
    window.print = vi.fn()
    const { container } = render(<DisplayQrCode kind="team" hasDevice={false} {...base} onOpenCard={open} />)
    await preview()
    expect(container.querySelector('.print-sign img')).toHaveAttribute('src', 'blob:qr')
    fireEvent.click(screen.getByRole('button', { name: 'Print sign' }))
    expect(window.print).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Download card' }))
    expect(open).toHaveBeenCalled()
  })

  it('shows no QR code and no fetch until the account can take payments', () => {
    render(<DisplayQrCode kind="team" hasDevice={false} {...base} tipLinkId="" tipLinkUrl={null} />)
    expect(screen.getByText('Your QR code is not ready yet')).toBeInTheDocument()
    expect(qr.fetchQrPng).not.toHaveBeenCalled()
  })

  it('says so when the code cannot be loaded', async () => {
    qr.fetchQrPng.mockRejectedValue(new Error('x'))
    render(<DisplayQrCode kind="service" hasDevice={false} {...base} />)
    await waitFor(() => expect(screen.getByText(/could not be loaded/)).toBeInTheDocument())
  })
})

describe('Tip link card entry point', () => {
  it('offers "Where to display it" only when given the guide', () => {
    const go = vi.fn()
    const props = { url: 'https://x/tip/1', hasDevice: false, onDownload: () => {}, onCopy: () => {} }
    const { rerender } = render(<TipLinkCard {...props} />)
    expect(screen.queryByRole('button', { name: /Where to display it/ })).not.toBeInTheDocument()
    rerender(<TipLinkCard {...props} onShowGuide={go} />)
    fireEvent.click(screen.getByRole('button', { name: /Where to display it/ }))
    expect(go).toHaveBeenCalled()
  })
})

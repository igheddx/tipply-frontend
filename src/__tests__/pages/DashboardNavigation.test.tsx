import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'

// The performer's dashboard is a big page, drawn in a simulated browser: stub the calls it makes at start-up, and keep the style lookup
// the table library needs answerable (see AdminDashboardRefund.test for why)
const { navigate, api } = vi.hoisted(() => {
  const ok = (data: unknown) => vi.fn(async () => ({ data }))
  return {
    navigate: vi.fn(),
    api: {
      getProfile: ok({ id: 'p1', firstName: 'Dave', lastName: 'L', stageName: 'Dave Lovett Piano', role: 'user', accountType: 'performer', tipAmounts: [5, 10, 15, 20, 50, 100] }),
      getDemoMode: ok({ demoMode: false }),
      getDashboardStats: vi.fn(),
      getDashboardMetrics: ok({ totalEarnings: 0, pendingPayouts: 0, pendingTips: 0, todaysTips: 0, stripeAvailableBalance: 0, stripeFuturePayouts: 0, stripeInTransit: 0, stripeLifetimeVolume: 0, stripeReadyToPayOut: 0 }),
      getRecentTips: ok([]),
      getTipHistory: ok({ items: [], total: 0, summary: null }),
      getDevices: ok([]),
      getDeletedDevices: ok([]),
      getConnectAccountStatus: ok(null),
      get: ok(null),
      put: ok(null),
      post: ok(null),
      delete: ok(null)
    }
  }
})

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))
vi.mock('@/services/showApi', () => ({ showApi: { enabled: async () => false, list: async () => ({ data: { shows: [], total: 0 } }), current: async () => ({ data: null }), best: async () => ({ data: { best: null, previousBest: null, celebrate: false } }), bestCelebrated: async () => ({ data: { ok: true } }) } }))
vi.mock('@/services/venueApi', () => ({ venueApi: { features: async () => ({ data: { venues: false } }), invitations: async () => ({ data: [] }), performerVenues: async () => ({ data: [] }), invites: async () => ({ data: [] }), currentSession: async () => ({ data: null }), myVenues: async () => ({ data: [] }) } }))
// The Live screen has its own tests; here it only has to be found
vi.mock('@/components/SongRequestMonitor', () => ({
  default: ({ isVisible, onClose }: any) => (isVisible ? <div role="dialog" aria-label="Live screen"><button onClick={onClose}>Close Live</button></div> : null)
}))
vi.mock('@/components/portal/AlertsPrompt', () => ({ default: () => <div>alerts offer</div> }))
vi.mock('@/components/portal/AlertsCard', () => ({ default: () => <div>alerts settings</div> }))

const realGetComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = ((element: Element) => realGetComputedStyle(element)) as typeof window.getComputedStyle

import Dashboard from '@/pages/Dashboard'

vi.setConfig({ testTimeout: 60000 })

const device = (over: Record<string, unknown> = {}) => ({
  id: 'd1', uuid: 'u1', serialNumber: 'SN1', nickname: 'Stage', isOnline: true, totalTipsReceived: 0, totalTipsCount: 0, lastTipReceived: new Date().toISOString(),
  qrCodeUrl: 'https://x/tip/d1', isAllowSongRequest: false, askForSongFirst: false, isSoundEnabled: false, isRandomLightEffect: false, soundId: 1, soundVolume: 'low', isPaused: false,
  effectConfiguration: '{"5":"effect1","10":"effect2","15":"effect3","20":"effect4","50":"effect5","100":"effect6"}', ...over
})

const stats = (devices: unknown[]) => ({
  totalDevices: devices.length, activeDevices: devices.length, totalTipsReceived: 0, totalTipsCount: 0, todayTipsReceived: 0, todayTipsCount: 0,
  thisWeekTipsReceived: 0, thisWeekTipsCount: 0, thisMonthTipsReceived: 0, thisMonthTipsCount: 0, devices, recentTips: [], tipLinkUrl: 'https://x/tip/LINK1'
})

const mainNav = async () => (await screen.findAllByRole('navigation', { name: 'Main' }))[0]

beforeEach(() => {
  navigate.mockReset()
  api.getDashboardStats.mockReset()
  api.getDashboardStats.mockResolvedValue({ data: stats([device()]) })
  localStorage.getItem = vi.fn((k: string) => (k === 'token' ? 'test-token' : null))
  window.history.replaceState({}, '', '/dashboard')
  window.scrollTo = vi.fn() as any
  global.fetch = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '', headers: new Headers() })) as any
})

describe('the performer dashboard, Live', () => {
  it('counts this month\'s tips the same way as the amount, so a waiting tip never shows as $5.00 beside "0 tips"', async () => {
    // The stats call counts charged tips only; the metrics call counts charged and waiting tips, like the amount does
    api.getDashboardMetrics.mockResolvedValue({ data: { totalEarnings: 0, pendingPayouts: 0, pendingTips: 5, todaysTips: 5, todaysTipsCount: 1, thisMonthTips: 5, thisMonthTipsCount: 1, stripeAvailableBalance: 0, stripeFuturePayouts: 0, stripeInTransit: 0, stripeLifetimeVolume: 0, stripeReadyToPayOut: 0 } })
    render(<Dashboard />)

    expect((await screen.findAllByText('$5.00', {}, { timeout: 20000 })).length).toBeGreaterThan(0)
    expect((await screen.findAllByText(/1 tip, before fees/)).length).toBeGreaterThan(0)
    expect(screen.queryByText(/^0 tips, before fees/)).toBeNull()
  })

  it('has a Live tab for a performer who does not take song requests, since Live shows every tip', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isAllowSongRequest: false })]) })
    render(<Dashboard />)

    const nav = await mainNav()
    expect(within(nav).getByRole('button', { name: /Live/ })).toBeInTheDocument()
  })

  it('opens the Live screen itself when the tab is tapped, not a page of buttons, and closing it returns to where they were', async () => {
    render(<Dashboard />)
    const nav = await mainNav()

    fireEvent.click(within(nav).getByRole('button', { name: /Live/ }))

    expect(await screen.findByRole('dialog', { name: 'Live screen' })).toBeInTheDocument()
    expect(screen.queryByText('Open full-screen view')).toBeNull() // the old launch page is gone
    fireEvent.click(screen.getByRole('button', { name: 'Close Live' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Live screen' })).toBeNull())
  })

  it('opens the Live screen straight away from the link in a tip alert (/dashboard?tab=monitor)', async () => {
    window.history.replaceState({}, '', '/dashboard?tab=monitor')
    render(<Dashboard />)

    expect(await screen.findByRole('dialog', { name: 'Live screen' })).toBeInTheDocument()
  })

  it('offers tip alerts on Home, and keeps the full alert settings on the Devices page', async () => {
    render(<Dashboard />)
    const nav = await mainNav()

    expect(await screen.findByText('alerts offer')).toBeInTheDocument() // Home
    expect(screen.queryByText('alerts settings')).toBeNull()

    fireEvent.click(within(nav).getByRole('button', { name: /Devices/ }))
    expect(await screen.findByText('alerts settings')).toBeInTheDocument()
  })
})

describe('the performer dashboard, Devices', () => {
  const openDevices = async () => {
    render(<Dashboard />)
    const nav = await mainNav()
    fireEvent.click(within(nav).getByRole('button', { name: /Devices/ }))
  }

  it('has one place for the tip buttons: the six amounts with the light for each, and no second list of lights on the device', async () => {
    await openDevices()

    const six = await screen.findByRole('list', { name: 'Tip buttons, left to right' })
    expect(within(six).getAllByRole('listitem')).toHaveLength(6)
    expect(screen.getByLabelText('Light for the $20 button')).toHaveValue('effect4')
    // the old per-device list of lights is gone
    expect(screen.queryByText('Light effect for each tip amount')).toBeNull()
  })

  it('does not claim a device is online: it says to check the light, and still shows Paused', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isOnline: true, isPaused: false })]) })
    await openDevices()

    expect(await screen.findByText('Check the light')).toBeInTheDocument()
    expect(screen.getByText(/Connects by cellular on its own/)).toBeInTheDocument()
    expect(screen.queryByText('Active')).toBeNull()
    expect(screen.queryByText('Offline')).toBeNull()
  })

  it('shows Paused for a paused device, with no Wi-Fi hint', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isPaused: true })]) })
    await openDevices()

    expect(await screen.findByText('Paused')).toBeInTheDocument()
    expect(screen.queryByText('Check the light')).toBeNull()
  })

  it('keeps sound, tone, volume, random light and the tip page link under "Advanced", closed until asked for', async () => {
    await openDevices()

    const fold = await screen.findByRole('button', { name: /Advanced/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Random light effect')).toBeNull()
    // by default a device shows only: status, pause and song requests. The tip link and QR code live on Home, not on a device.
    expect(screen.queryByRole('button', { name: /Print QR code/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Pause/ })).toBeInTheDocument()
    expect(screen.getByText('Song requests')).toBeInTheDocument()

    fireEvent.click(fold)
    expect(await screen.findByText('Random light effect')).toBeInTheDocument()
    expect(screen.getByText('Tone')).toBeInTheDocument()
    expect(screen.getByText('Volume')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open tip page' })).toBeNull()
  })

  it('shows the permanent tip link and QR code on Home, one for the account and not one per device', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device(), device({ id: 'd2', uuid: 'u2', nickname: 'Bar', isPrimary: false })]) })
    render(<Dashboard />)
    expect(await screen.findByTestId('tip-link-url')).toHaveTextContent('https://x/tip/LINK1')
    expect(screen.getAllByRole('button', { name: /Print QR code/ })).toHaveLength(1)
  })

  it('holds the tip link back until the account can take payments, and says why', async () => {
    api.getDashboardStats.mockResolvedValue({ data: { ...stats([device()]), tipLinkUrl: null, tipLinkReady: false } })
    render(<Dashboard />)
    expect(await screen.findByTestId('tip-link-locked')).toBeInTheDocument()
    expect(screen.queryByTestId('tip-link-url')).toBeNull()
    expect(screen.queryByRole('button', { name: /Print QR code/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
    // one tap: no detour through Profile and its Payouts tab
    fireEvent.click(screen.getAllByRole('button', { name: 'Set up payouts' })[0])
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/stripe/profile-onboarding-link', {}))
    expect(navigate).not.toHaveBeenCalledWith('/profile')
  })

  it('says Stripe is pending and continues verification in one tap', async () => {
    api.getProfile.mockResolvedValueOnce({ data: { id: 'p1', firstName: 'Dave', lastName: 'L', stageName: 'Dave', role: 'user', accountType: 'performer', stripeAccountId: 'acct_1', tipAmounts: [5, 10, 15, 20, 50, 100] } })
    api.get.mockImplementation(async (url: string) => ({ data: url.includes('profile-stripe-status') ? { IsEnabled: true, ChargesEnabled: true, PayoutsEnabled: false } : null }))
    api.getDashboardStats.mockResolvedValue({ data: { ...stats([device()]), tipLinkUrl: null, tipLinkReady: false } })
    api.post.mockResolvedValue({ data: { onboardingUrl: '#stripe' } })
    render(<Dashboard />)
    expect(await screen.findByText('Stripe verification pending')).toBeInTheDocument()
    const continueButtons = await screen.findAllByRole('button', { name: 'Continue with Stripe' })
    expect(continueButtons.length).toBeGreaterThan(0) // the set-up step and the locked tip link card
    fireEvent.click(continueButtons[0])
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/api/stripe/profile-verification-link', {}))
    expect(navigate).not.toHaveBeenCalledWith('/profile')
    api.get.mockImplementation(async () => ({ data: null }))
  })

  it('shows the tip link on Home even before any device is added', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([]) })
    render(<Dashboard />)
    expect(await screen.findByTestId('tip-link-url')).toBeInTheDocument()
    expect(screen.getByText(/takes tips without a device/)).toBeInTheDocument()
  })

  it('lets the owner choose which device the tip link opens, only when there are several', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isPrimary: true }), device({ id: 'd2', uuid: 'u2', nickname: 'Bar', isPrimary: false })]) })
    api.put.mockResolvedValue({ data: { success: true } })
    await openDevices()
    expect(await screen.findByText('Opens from your tip link')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Use for my tip link' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/api/devices/d2/primary', {}))
    expect(await screen.findByText('Opens from your tip link')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Use for my tip link' })).toBeInTheDocument() // now offered on the other device
  })

  it('does not offer a choice with a single device', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isPrimary: true })]) })
    await openDevices()
    await screen.findByText('Song requests')
    expect(screen.queryByRole('button', { name: 'Use for my tip link' })).toBeNull()
  })

  it('shows "ask when an amount is tapped" only under a device that takes song requests', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isAllowSongRequest: false })]) })
    await openDevices()
    await screen.findByText('Your six tip buttons')
    expect(screen.queryByRole('switch', { name: 'Ask when an amount is tapped' })).toBeNull()
  })

  it('shows it when the device takes song requests', async () => {
    api.getDashboardStats.mockResolvedValue({ data: stats([device({ isAllowSongRequest: true })]) })
    await openDevices()
    expect(await screen.findByRole('switch', { name: 'Ask when an amount is tapped' })).toBeInTheDocument()
  })
})

describe('the performer dashboard, Tips', () => {
  it('opens on Shows when shows are switched on, with the list of every tip one tap away', async () => {
    const showApi = (await import('@/services/showApi')).showApi as any
    showApi.enabled = async () => true
    render(<Dashboard />)
    const nav = await mainNav()

    fireEvent.click(within(nav).getByRole('button', { name: /^Tips/ }))

    const tabs = await screen.findAllByRole('tab')
    const names = tabs.map(t => t.textContent)
    expect(names).toContain('Shows')
    expect(names).toContain('All tips')
    expect(names.indexOf('Shows')).toBeLessThan(names.indexOf('All tips')) // Shows first
    expect(screen.getByRole('tab', { name: 'Shows' })).toHaveAttribute('aria-selected', 'true')
    showApi.enabled = async () => false
  })

  it('has no Shows tab when shows are off, and goes straight to the tips', async () => {
    render(<Dashboard />)
    const nav = await mainNav()

    fireEvent.click(within(nav).getByRole('button', { name: /^Tips/ }))
    await screen.findByText('Every tip, before and after fees.') // the Tips page is showing
    expect(screen.queryByRole('tab', { name: 'Shows' })).toBeNull()
  })
})

import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { AdminTipAlerts } from '@/components/AdminTipAlerts'

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))
vi.mock('@/utils/pushAlerts', () => ({
  getPushSupport: vi.fn(() => 'ready'),
  loadPushConfig: vi.fn(async () => ({ enabled: true, publicKey: 'k' })),
  notificationPermission: vi.fn(() => 'default'),
  currentSubscription: vi.fn(async () => null),
  enablePushAlerts: vi.fn(async () => 'on'),
  disablePushAlerts: vi.fn(async () => undefined),
  getEnableFailure: vi.fn(() => '')
}))

describe('AdminTipAlerts', () => {
  beforeEach(() => {
    api.get.mockReset()
    api.put.mockReset()
  })

  it('starts off and saves the switch both ways', async () => {
    api.get.mockResolvedValue({ data: { enabled: false } })
    api.put.mockImplementation(async (_u: string, body: { enabled: boolean }) => ({ data: { enabled: body.enabled } }))
    render(<AdminTipAlerts />)
    const toggle = await screen.findByRole('switch', { name: 'Alert me for every tip' })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(toggle)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
    expect(api.put).toHaveBeenCalledWith('/api/admin/tip-alerts', { enabled: true })

    fireEvent.click(toggle)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
    expect(api.put).toHaveBeenLastCalledWith('/api/admin/tip-alerts', { enabled: false })
  })

  it('shows the saved state and puts the switch back when saving fails', async () => {
    api.get.mockResolvedValue({ data: { enabled: true } })
    api.put.mockResolvedValue({ error: 'nope' })
    render(<AdminTipAlerts />)
    const toggle = await screen.findByRole('switch', { name: 'Alert me for every tip' })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))

    fireEvent.click(toggle)
    expect(await screen.findByText('Could not save. Please try again.')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-checked', 'true')
  })
})

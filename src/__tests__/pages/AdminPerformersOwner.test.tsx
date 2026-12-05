import React from 'react'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AdminDashboard from '@/pages/AdminDashboard'

const { mockNavigate, api } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  api: { getProfile: vi.fn(), get: vi.fn(), post: vi.fn(), put: vi.fn() }
}))
vi.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))
vi.mock('@/components/PerformerInsights', () => ({ default: () => <div>insights body</div> }))

vi.setConfig({ testTimeout: 60000 })
const realGetComputedStyle = window.getComputedStyle.bind(window)
window.getComputedStyle = ((element: Element) => realGetComputedStyle(element)) as typeof window.getComputedStyle

const row = (over: Record<string, unknown>) => ({
  firstName: 'A', lastName: 'B', stageName: null, platformFeePercentage: 7, totalTips: 3, totalGross: 40, totalEarnings: 35, totalPlatformFees: 1,
  isActive: true, createdAt: '2026-11-01T00:00:00Z', collectingFor: 'self', ...over
})

describe('admin performers list: the owner who also performs', () => {
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset())
    localStorage.getItem = vi.fn((k: string) => (k === 'token' ? 'test-token' : null))
    api.getProfile.mockResolvedValue({ data: { role: 'root_admin' } })
    api.get.mockImplementation(async (url: string) => ({
      data: url.includes('/api/admin/performers')
        ? [row({ id: 'p1', firstName: 'Pat', email: 'pat@x.test', role: 'user' }), row({ id: 'o1', firstName: 'Dominic', email: 'owner@x.test', role: 'root_admin' })]
        : null
    }))
    api.post.mockResolvedValue({ data: null })
  })

  it('shows the owner with an Admin label and no Change fee button, while ordinary performers keep theirs', async () => {
    render(<AdminDashboard />)
    const nav = (await screen.findAllByRole('navigation', { name: 'Main' }))[0]
    fireEvent.click(within(nav).getByRole('button', { name: /Performers/ }))

    const owner = (await screen.findByText('owner@x.test')).closest('tr')!
    expect(within(owner).getByText('Admin')).toBeInTheDocument()
    expect(within(owner).getByText('Admin account')).toBeInTheDocument()
    expect(within(owner).queryByRole('button', { name: 'Change fee' })).toBeNull()

    const pat = screen.getByText('pat@x.test').closest('tr')!
    expect(within(pat).getByRole('button', { name: 'Change fee' })).toBeInTheDocument()
    expect(within(pat).queryByText('Admin')).toBeNull()
  })
})

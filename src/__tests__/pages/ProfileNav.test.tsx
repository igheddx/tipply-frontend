import React from 'react'
import { render, screen, within } from '@testing-library/react'
import { vi, describe, it, expect } from 'vitest'

const { navigate, api, profile } = vi.hoisted(() => {
  const profile: Record<string, unknown> = { id: 'p1', firstName: 'Jay', lastName: 'Cole', email: 'j@x.test', stageName: 'Food 4 Thought', role: 'user', accountType: 'performer', collectingFor: 'team' }
  const ok = (data: unknown) => vi.fn(async () => ({ data }))
  return {
    navigate: vi.fn(),
    profile,
    api: { getProfile: vi.fn(async () => ({ data: profile })), getConnectAccountStatus: ok(null), get: ok(null), put: ok(null), post: ok(null), delete: ok(null) }
  }
})

vi.mock('react-router-dom', () => ({ useNavigate: () => navigate, useLocation: () => ({ pathname: '/profile', search: '' }), Link: ({ children }: any) => <a>{children}</a> }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))

import Profile from '@/pages/Profile'

describe('the Profile page menu', () => {
  it('has no Songs entry for a business', async () => {
    render(<Profile />)
    const nav = (await screen.findAllByRole('navigation', { name: 'Main' }))[0]
    expect(within(nav).getByRole('button', { name: /Devices/ })).toBeInTheDocument()
    expect(within(nav).queryByRole('button', { name: /Songs/ })).toBeNull()
  })

  it('keeps Songs for a person', async () => {
    profile.collectingFor = 'self'
    render(<Profile />)
    const nav = (await screen.findAllByRole('navigation', { name: 'Main' }))[0]
    expect(within(nav).getByRole('button', { name: /Songs/ })).toBeInTheDocument()
  })
})

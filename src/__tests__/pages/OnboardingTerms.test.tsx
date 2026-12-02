import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import Onboarding from '@/pages/Onboarding'

const api = vi.hoisted(() => ({
  createProfileOnboarding: vi.fn(), login: vi.fn(), post: vi.fn(), sendOnboardingVerification: vi.fn(), validateOnboardingCode: vi.fn(),
  checkDeviceExists: vi.fn(), checkDetectedDeviceBySerialNumber: vi.fn(), registerDeviceOnboarding: vi.fn(), createConnectAccount: vi.fn(), getConnectAccountStatus: vi.fn()
}))
vi.mock('@/services/api', () => ({ default: api, apiService: api }))
const venueApi = vi.hoisted(() => ({ features: vi.fn(), invitePreview: vi.fn() }))
vi.mock('@/services/venueApi', () => ({ venueApi }))
const termsApi = vi.hoisted(() => ({ current: vi.fn() }))
vi.mock('@/services/termsApi', async () => ({ ...(await vi.importActual<object>('@/services/termsApi')), termsApi }))
vi.mock('@/utils/encryption', () => ({ getEncryptDecryptNoUserName: vi.fn(async () => undefined) }))

const terms = { version: '1.0', effectiveDate: '2026-12-02T00:00:00Z', summary: ['A point'], body: '# Terms of Service\n\n## 1. Fees\n\nPerformers pay a flat 10%.' }
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const open = () => render(<MemoryRouter initialEntries={['/onboarding']}><Routes><Route path="/onboarding" element={<Onboarding />} /></Routes></MemoryRouter>)
const fill = () => {
  type('First name', 'Ann'); type('Last name', 'Singer'); type('Stage name', 'Annie')
  type('Email', 'ann@x.test'); type('Password', 'password1'); type('Confirm password', 'password1')
}

describe('agreeing to the terms when signing up', () => {
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset())
    venueApi.features.mockReset().mockResolvedValue({ data: { venues: false } })
    venueApi.invitePreview.mockReset().mockResolvedValue({ data: null })
    termsApi.current.mockReset().mockResolvedValue({ data: terms })
    api.createProfileOnboarding.mockResolvedValue({ data: {} })
    api.sendOnboardingVerification.mockResolvedValue({ data: {} })
    api.validateOnboardingCode.mockResolvedValue({ data: {} })
  })

  it('has to be ticked: nothing is ticked for them, and without it no code is sent', async () => {
    open()
    const tick = await screen.findByRole('checkbox', { name: /I agree to the Tipwave Terms of Service \(version 1.0\)/ })
    expect(tick).not.toBeChecked()
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Please agree to the Terms of Service to continue')).toBeInTheDocument()
    expect(api.sendOnboardingVerification).not.toHaveBeenCalled()
  })

  it('the terms can be read from the link, and agreeing there ticks the box', async () => {
    open()
    await screen.findByRole('checkbox', { name: /I agree to the Tipwave/ })
    fireEvent.click(screen.getByRole('button', { name: 'Terms of Service' }))
    const dialog = await screen.findByRole('dialog', { name: 'Terms of Service' })
    expect(within(dialog).getByText('Performers pay a flat 10%.')).toBeInTheDocument()
    expect(within(dialog).getByText(/Version 1.0/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'I agree' }))
    expect(screen.queryByRole('dialog', { name: 'Terms of Service' })).toBeNull()
    expect(screen.getByRole('checkbox', { name: /I agree to the Tipwave/ })).toBeChecked()
  })

  it('sends the version they agreed to with the new account', async () => {
    open()
    fireEvent.click(await screen.findByRole('checkbox', { name: /I agree to the Tipwave/ }))
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    fireEvent.change(await screen.findByLabelText('Verification code'), { target: { value: '123456' } })

    await waitFor(() => expect(api.createProfileOnboarding).toHaveBeenCalled())
    expect(api.createProfileOnboarding.mock.calls[0][0]).toMatchObject({ email: 'ann@x.test', acceptedTermsVersion: '1.0' })
  })

  it('has no tick box, and does not block signing up, when no terms are published', async () => {
    termsApi.current.mockResolvedValue({ error: 'none' })
    open()
    await screen.findByLabelText('Stage name')
    expect(screen.queryByRole('checkbox', { name: /Terms of Service/ })).toBeNull()
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(api.sendOnboardingVerification).toHaveBeenCalled())
  })
})

import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import Onboarding from '@/pages/Onboarding'
import { BIO_MAX } from '@/utils/bio'

const api = vi.hoisted(() => ({ createProfileOnboarding: vi.fn(), login: vi.fn(), post: vi.fn() }))
vi.mock('@/services/api', () => ({ default: api, apiService: api }))
const venueApi = vi.hoisted(() => ({ features: vi.fn(), invitePreview: vi.fn() }))
vi.mock('@/services/venueApi', () => ({ venueApi }))
vi.mock('@/utils/encryption', () => ({ getEncryptDecryptNoUserName: vi.fn(async () => undefined) }))

describe('the bio on signup', () => {
  beforeEach(() => {
    venueApi.features.mockReset().mockResolvedValue({ data: { venues: false } })
    venueApi.invitePreview.mockReset().mockResolvedValue({ data: null })
  })

  it('is a short line: the field stops at the limit and counts what is typed', async () => {
    render(
      <MemoryRouter initialEntries={['/onboarding']}>
        <Routes><Route path="/onboarding" element={<Onboarding />} /></Routes>
      </MemoryRouter>
    )
    fireEvent.click(await screen.findByText(/Add a phone number and bio/))
    const bio = screen.getByLabelText(/Bio/) as HTMLTextAreaElement

    expect(bio).toHaveAttribute('maxLength', String(BIO_MAX))
    fireEvent.change(bio, { target: { value: 'Hello there' } })
    expect(screen.getByText(`11 / ${BIO_MAX}`)).toBeInTheDocument()
  })
})

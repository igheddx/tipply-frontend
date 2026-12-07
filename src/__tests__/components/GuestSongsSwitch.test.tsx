import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { GuestSongsSwitch } from '@/components/songs/GuestSongsSwitch'

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))

beforeEach(() => {
  api.get.mockReset()
  api.put.mockReset()
})

describe('Let guests type their own song', () => {
  it('shows the performer\'s current choice and saves a change', async () => {
    api.get.mockResolvedValue({ data: { enabled: false, isDefault: true } })
    api.put.mockResolvedValue({ data: { enabled: true } })
    render(<GuestSongsSwitch />)

    const toggle = await screen.findByRole('switch', { name: 'Let guests type their own song' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(toggle)

    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
    expect(api.put).toHaveBeenCalledWith('/api/guest-songs/setting', { enabled: true })
  })

  it('starts on for a performer whose list is empty', async () => {
    api.get.mockResolvedValue({ data: { enabled: true, isDefault: true } })
    render(<GuestSongsSwitch />)
    expect(await screen.findByRole('switch')).toHaveAttribute('aria-checked', 'true')
  })

  it('keeps the old choice and says so when it cannot save', async () => {
    api.get.mockResolvedValue({ data: { enabled: false, isDefault: false } })
    api.put.mockResolvedValue({ error: 'nope' })
    render(<GuestSongsSwitch />)
    const toggle = await screen.findByRole('switch')
    fireEvent.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent('could not save')
    expect(toggle).toHaveAttribute('aria-checked', 'false')
  })
})

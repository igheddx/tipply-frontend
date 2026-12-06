import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { YourTipsSheet } from '@/components/tip/YourTipsSheet'

const api = vi.hoisted(() => ({ forTipper: vi.fn() }))
vi.mock('@/services/tipperHistoryApi', () => ({ tipperHistoryApi: api }))

const tip = (id: string, over: Record<string, unknown> = {}) => ({
  id, amount: 10, createdAt: '2026-12-05T21:30:00Z', status: 'sent', performerName: 'Dave Lovett Piano', songTitle: null, artist: null, ...over
})

beforeEach(() => api.forTipper.mockReset())

describe('Your tips', () => {
  it('lists each tip with who, how much, the song and artist asked for, and when', async () => {
    api.forTipper.mockResolvedValue({ items: [tip('a', { songTitle: 'American Girl', artist: 'Tom Petty' }), tip('b', { amount: 5 })], total: 2, page: 1, pageSize: 20 })
    render(<YourTipsSheet open userId="u1" onClose={() => {}} />)

    expect(await screen.findByText('American Girl · Tom Petty')).toBeInTheDocument()
    expect(screen.getAllByText('Dave Lovett Piano')).toHaveLength(2)
    expect(screen.getByText('$10')).toBeInTheDocument()
    expect(screen.getByText('$5')).toBeInTheDocument()
    expect(screen.getByText('Showing 2 of 2')).toBeInTheDocument()
    expect(api.forTipper).toHaveBeenCalledWith('u1', 1)
  })

  it('marks a refunded tip and a tip that was not charged', async () => {
    api.forTipper.mockResolvedValue({ items: [tip('a', { status: 'refunded' }), tip('b', { status: 'not_charged' })], total: 2, page: 1, pageSize: 20 })
    render(<YourTipsSheet open userId="u1" onClose={() => {}} />)

    expect(await screen.findByText(/· Refunded/)).toBeInTheDocument()
    expect(screen.getByText(/· Not charged/)).toBeInTheDocument()
  })

  it('shows every tip: "Show more" loads the next page and the last tip appears', async () => {
    const first = Array.from({ length: 20 }, (_, i) => tip(`t${i}`, { amount: 5 }))
    api.forTipper.mockResolvedValueOnce({ items: first, total: 21, page: 1, pageSize: 20 })
    api.forTipper.mockResolvedValueOnce({ items: [tip('last', { amount: 99, songTitle: 'The Last Song' })], total: 21, page: 2, pageSize: 20 })
    render(<YourTipsSheet open userId="u1" onClose={() => {}} />)

    expect(await screen.findByText('Showing 20 of 21')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }))

    expect(await screen.findByText('The Last Song')).toBeInTheDocument()
    expect(screen.getByText('Showing 21 of 21')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
    expect(api.forTipper).toHaveBeenLastCalledWith('u1', 2)
  })

  it('says so when there are no tips yet', async () => {
    api.forTipper.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 20 })
    render(<YourTipsSheet open userId="u1" onClose={() => {}} />)
    expect(await screen.findByText(/Your tips will show here/)).toBeInTheDocument()
  })

  it('offers to try again when it cannot load', async () => {
    api.forTipper.mockRejectedValueOnce(new Error('x'))
    api.forTipper.mockResolvedValueOnce({ items: [tip('a')], total: 1, page: 1, pageSize: 20 })
    render(<YourTipsSheet open userId="u1" onClose={() => {}} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByText('$10')).toBeInTheDocument())
  })

  it('asks nothing while closed', () => {
    render(<YourTipsSheet open={false} userId="u1" onClose={() => {}} />)
    expect(api.forTipper).not.toHaveBeenCalled()
  })
})

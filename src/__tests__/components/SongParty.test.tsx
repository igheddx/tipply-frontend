import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import SongManagement from '@/components/SongManagement'
import { SongPickerSheet } from '@/components/tip/SongPickerSheet'

vi.mock('@/utils/config', () => ({ API_BASE_URL: 'http://api.test', getApiBaseUrl: () => 'http://api.test' }))

const headers = (h: Record<string, string>) => ({ get: (k: string) => h[k] ?? null })
const bodyOf = (call?: { init?: RequestInit }) => JSON.parse(String(call?.init?.body ?? '{}'))

describe('party songs in song management', () => {
  const song = (id: string, title: string, isParty = false) => ({
    id, songTitle: title, artist: 'Band', album: '', genre: '', isActive: true, isFavorite: false, isParty, createdAt: '2026-11-01T00:00:00Z'
  })
  let calls: Array<{ url: string; init?: RequestInit }> = []

  const mockApi = (catalog = [song('a', 'Alpha', true), song('b', 'Beta')], opts: { partyOk?: boolean } = {}) => {
    calls = []
    global.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      calls.push({ url, init })
      if (url.includes('/my-songs/')) {
        const list = url.includes('partyOnly=true') ? catalog.filter(c => c.isParty) : catalog
        return Promise.resolve({
          ok: true,
          json: async () => list,
          headers: headers({ 'X-Total-Count': String(list.length), 'X-Favorite-Count': '0', 'X-Party-Count': String(catalog.filter(c => c.isParty).length) })
        })
      }
      if (url.includes('/bulk-party')) return Promise.resolve({ ok: true, json: async () => ({ successCount: 2 }) })
      if (url.includes('/party')) return Promise.resolve({ ok: opts.partyOk ?? true, json: async () => ({}) })
      return Promise.resolve({ ok: true, json: async () => ({}), headers: headers({}) })
    }) as any
  }

  beforeEach(() => {
    ;(localStorage.getItem as any).mockReset?.()
  })

  it('has a party mark on every song, and one tap sets it', async () => {
    mockApi()
    render(<SongManagement profileId="p1" />)
    fireEvent.click(screen.getByRole('tab', { name: /My catalog/ }))

    const mark = await screen.findByRole('button', { name: 'Mark Beta as a dance and party song' })
    expect(screen.getByRole('button', { name: 'Remove Alpha from dance and party songs' })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(mark)
    expect(screen.getByRole('button', { name: 'Remove Beta from dance and party songs' })).toBeInTheDocument()
    await waitFor(() => expect(calls.some(c => c.url.includes('/b/party') && c.init?.method === 'PUT')).toBe(true))
    expect(bodyOf(calls.find(c => c.url.includes('/b/party')))).toEqual({ isParty: true })
  })

  it('puts the mark back and says so when the save fails', async () => {
    mockApi(undefined, { partyOk: false })
    render(<SongManagement profileId="p1" />)
    fireEvent.click(screen.getByRole('tab', { name: /My catalog/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Mark Beta as a dance and party song' }))

    expect(await screen.findByText('Could not save that. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark Beta as a dance and party song' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('filters the catalog to dance and party songs, with the count', async () => {
    mockApi()
    render(<SongManagement profileId="p1" />)
    fireEvent.click(screen.getByRole('tab', { name: /My catalog/ }))
    await screen.findByText('Beta')

    fireEvent.click(screen.getByRole('button', { name: /^Dance and Party \(1\)/ }))
    await waitFor(() => expect(calls.some(c => c.url.includes('partyOnly=true'))).toBe(true))
    await waitFor(() => expect(screen.queryByText('Beta')).toBeNull())
    expect(screen.getByText('Alpha')).toBeInTheDocument()
  })

  it('marks several selected songs at once', async () => {
    mockApi()
    render(<SongManagement profileId="p1" />)
    fireEvent.click(screen.getByRole('tab', { name: /My catalog/ }))
    fireEvent.click(await screen.findByLabelText('Select Alpha'))
    fireEvent.click(screen.getByLabelText('Select Beta'))

    fireEvent.click(screen.getByRole('button', { name: 'Mark party' }))
    await waitFor(() => expect(calls.some(c => c.url.includes('/bulk-party'))).toBe(true))
    expect(bodyOf(calls.find(c => c.url.includes('/bulk-party')))).toEqual({ profileId: 'p1', songIds: ['a', 'b'], isParty: true })
  })
})

describe('party songs in the audience song picker', () => {
  const songs = [
    { id: 's1', songTitle: 'Dancing Queen', artist: 'ABBA', isParty: true },
    { id: 's2', songTitle: 'Easy On Me', artist: 'Adele' }
  ]

  const respond = (partyCount: string, list = songs) => {
    global.fetch = vi.fn().mockImplementation((url: string) => {
      const onlyParty = String(url).includes('partyOnly=true')
      const items = onlyParty ? list.filter(s => (s as any).isParty) : list
      return Promise.resolve({ ok: true, json: async () => items, headers: headers({ 'X-Party-Count': partyCount }) })
    }) as any
  }

  it('marks party songs with a Party label', async () => {
    respond('1')
    render(<SongPickerSheet open deviceUuid="dev-1" onClose={() => {}} onPick={() => {}} />)
    await screen.findByText('Dancing Queen')

    const marks = document.querySelectorAll('[data-party-mark="true"]')
    expect(marks).toHaveLength(1)
    expect(marks[0]).toHaveTextContent('Party')
  })

  it('offers "Dance and Party songs" only when the performer has marked some, and filters to them', async () => {
    respond('1')
    render(<SongPickerSheet open deviceUuid="dev-1" onClose={() => {}} onPick={() => {}} />)
    await screen.findByText('Easy On Me')

    fireEvent.click(await screen.findByRole('button', { name: 'Dance and Party songs' }))
    await waitFor(() => expect(screen.queryByText('Easy On Me')).toBeNull())
    expect(screen.getByText('Dancing Queen')).toBeInTheDocument()
    const urls = (global.fetch as any).mock.calls.map((c: any[]) => c[0] as string)
    expect(urls.some((u: string) => u.includes('partyOnly=true'))).toBe(true)
    // inside the filter every song is a party song, so the label is not repeated on each row
    expect(document.querySelectorAll('[data-party-mark="true"]')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'All songs' }))
    expect(await screen.findByText('Easy On Me')).toBeInTheDocument()
  })

  it('shows no filter and no label when no song is marked', async () => {
    respond('0', [{ id: 's2', songTitle: 'Easy On Me', artist: 'Adele' }])
    render(<SongPickerSheet open deviceUuid="dev-1" onClose={() => {}} onPick={() => {}} />)
    await screen.findByText('Easy On Me')

    expect(screen.queryByRole('button', { name: 'Dance and Party songs' })).toBeNull()
    expect(document.querySelectorAll('[data-party-mark="true"]')).toHaveLength(0)
  })

  it('keeps the search inside the filter', async () => {
    respond('1')
    render(<SongPickerSheet open deviceUuid="dev-1" onClose={() => {}} onPick={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Dance and Party songs' }))
    fireEvent.change(screen.getByLabelText('Search songs or artists'), { target: { value: 'queen' } })

    await waitFor(() => {
      const urls = (global.fetch as any).mock.calls.map((c: any[]) => c[0] as string)
      expect(urls.some((u: string) => u.includes('search=queen') && u.includes('partyOnly=true'))).toBe(true)
    })
  })
})

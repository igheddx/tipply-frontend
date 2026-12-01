import { render, screen, fireEvent, within } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { SongInsights } from '@/components/insights/SongInsights'
import { SongsSection } from '@/components/insights/SongsSection'
import { TopSongCard } from '@/components/insights/TopSongCard'
import { AdminPerformerPanel } from '@/components/shows/AdminPerformerPanel'
import { shareText, trendOf, trendText } from '@/utils/songInsights'
import type { SongInsightsData } from '@/services/songInsightsApi'

const api = vi.hoisted(() => ({ mine: vi.fn(), admin: vi.fn() }))
vi.mock('@/services/songInsightsApi', () => ({ songInsightsApi: api }))
vi.mock('@/components/shows/AdminPerformerShows', () => ({ AdminPerformerShows: () => <div>Shows view</div> }))
vi.mock('@/components/PerformerSongRequests', () => ({ default: () => <div>By day view</div> }))

const show = (i: number, requests: number) => ({ showId: `s${i}`, name: i === 8 ? 'Late set' : null, startedAt: `2026-11-${String(i + 10).padStart(2, '0')}T23:00:00Z`, requests })
const figures = (over: Partial<SongInsightsData> = {}): SongInsightsData => ({
  songRequestsOn: true,
  totalRequests: 42,
  uniqueSongs: 17,
  mostRequested: [{ songTitle: 'Essence', artist: 'Wizkid' }],
  mostRequestedCount: 9,
  hasFavorites: true,
  favoriteRequests: 16,
  recentShows: [1, 2, 3, 4, 5, 6, 7, 8].map(i => show(i, i)),
  ...over
})

beforeEach(() => {
  api.mine.mockReset()
  api.admin.mockReset()
})

describe('trend and share', () => {
  it('fits a line and puts it into words', () => {
    expect(trendOf([1, 2, 3, 4])).toEqual({ line: [1, 2, 3, 4], perShow: 1, direction: 'up' })
    expect(trendText([1, 2, 3, 4])).toBe('Trending up: about 1 more per show')
    expect(trendText([9, 7, 6, 3])).toBe('Trending down: about 1.9 fewer per show')
    expect(trendText([4, 5, 4, 5, 4])).toBe('Holding steady')
    expect(trendText([2, 8])).toBe('A trend line appears after 3 finished shows')
    expect(trendText([0, 0, 0])).toBe('No requests in these shows')
  })

  it('never draws the line below zero', () => {
    expect(Math.min(...trendOf([9, 0, 0, 0, 0])!.line)).toBe(0)
  })

  it('does not round a part up to everything or down to nothing', () => {
    expect(shareText(16, 42)).toBe('38%')
    expect(shareText(999, 1000)).toBe('99%')
    expect(shareText(1, 1000)).toBe('<1%')
    expect(shareText(0, 10)).toBe('0%')
    expect(shareText(10, 10)).toBe('100%')
  })
})

describe('SongInsights', () => {
  const retry = vi.fn()

  it('shows the all-time counts, the most requested song, the favorite share and every recent show', () => {
    render(<SongInsights data={figures()} onRetry={retry} />)

    expect(screen.getByTestId('unique-songs')).toHaveTextContent('17')
    expect(screen.getByTestId('total-requests')).toHaveTextContent('42')
    expect(screen.getByTestId('most-requested')).toHaveTextContent('Essence')
    expect(screen.getByText('9 requests')).toBeInTheDocument()
    expect(screen.getByText('Your favorites')).toBeInTheDocument()
    expect(screen.getByTestId('favorite-share')).toHaveTextContent('38%')
    expect(screen.getByText('16 of 42 requests')).toBeInTheDocument()
    expect(screen.getByText('Last 8 shows · Trending up: about 1 more per show')).toBeInTheDocument()
    const bars = within(screen.getByRole('list', { name: 'Requests in each show' })).getAllByRole('listitem')
    expect(bars).toHaveLength(8)
    expect(bars[7]).toHaveTextContent('Late set: 8 requests')
  })

  it('says so when nothing is starred instead of showing 0%', () => {
    render(<SongInsights data={figures({ hasFavorites: false, favoriteRequests: 0 })} onRetry={retry} />)
    expect(screen.getByText(/Star songs in My songs/)).toBeInTheDocument()
    expect(screen.queryByTestId('favorite-share')).not.toBeInTheDocument()
  })

  it('lists every one of many tied songs on request', () => {
    const tied = Array.from({ length: 200 }, (_, i) => ({ songTitle: `Song ${i + 1}`, artist: 'A' }))
    render(<SongInsights data={figures({ mostRequested: tied, mostRequestedCount: 1 })} onRetry={retry} />)

    expect(screen.getByText('200 songs tied, 1 request each')).toBeInTheDocument()
    expect(screen.queryByText('Song 200')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all 200' }))
    expect(screen.getByText('Song 200')).toBeInTheDocument()
  })

  it('has plain states for no requests, no finished show and a failed read', () => {
    const { rerender } = render(<SongInsights data={figures({ totalRequests: 0, mostRequested: [] })} onRetry={retry} />)
    expect(screen.getByText('No song requests yet')).toBeInTheDocument()

    rerender(<SongInsights data={figures({ recentShows: [] })} onRetry={retry} />)
    expect(screen.getByText('The trend appears after the first finished show.')).toBeInTheDocument()

    rerender(<SongInsights data={null} onRetry={retry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalled()
  })
})

describe('Songs page', () => {
  const page = () => render(<SongsSection><div>Song list</div></SongsSection>)

  it('opens on Insights when there are requests, with the song list one tap away', async () => {
    api.mine.mockResolvedValue({ data: figures() })
    page()

    expect(await screen.findByTestId('total-requests')).toBeInTheDocument()
    expect(screen.queryByText('Song list')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'My songs' }))
    expect(screen.getByText('Song list')).toBeInTheDocument()
  })

  it('opens on the song list when nothing has been requested yet', async () => {
    api.mine.mockResolvedValue({ data: figures({ totalRequests: 0, mostRequested: [] }) })
    page()

    expect(await screen.findByText('Song list')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Insights' })).toBeInTheDocument()
  })

  it('is just the song list for a performer who takes no requests and never had one', async () => {
    api.mine.mockResolvedValue({ data: figures({ songRequestsOn: false, totalRequests: 0, mostRequested: [] }) })
    page()

    expect(await screen.findByText('Song list')).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('still gives the song list when the figures cannot be read', async () => {
    api.mine.mockResolvedValue({ error: 'nope' })
    page()
    expect(await screen.findByText('Song list')).toBeInTheDocument()
  })
})

describe('Home card', () => {
  it('names the top song and opens the insights', async () => {
    api.mine.mockResolvedValue({ data: figures() })
    const open = vi.fn()
    render(<TopSongCard onSeeInsights={open} />)

    expect(await screen.findByText('Essence')).toBeInTheDocument()
    expect(screen.getByText('Wizkid · 9 requests')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Song insights' }))
    expect(open).toHaveBeenCalled()
  })

  it('stays away until there has been a request', async () => {
    api.mine.mockResolvedValue({ data: figures({ totalRequests: 0, mostRequested: [] }) })
    const { container } = render(<TopSongCard onSeeInsights={() => {}} />)
    await vi.waitFor(() => expect(api.mine).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Admin', () => {
  it('shows a performer’s insights under their account, worded for someone else', async () => {
    api.admin.mockResolvedValue({ data: figures() })
    render(<AdminPerformerPanel profileId="p1" collectingFor="self" />)
    expect(api.admin).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('tab', { name: 'Song insights' }))

    expect(await screen.findByTestId('total-requests')).toHaveTextContent('42')
    expect(screen.getByText('Artist favorites')).toBeInTheDocument()
    expect(api.admin).toHaveBeenCalledWith('p1')
    expect(api.mine).not.toHaveBeenCalled()
  })

  it('offers no song insights for a business', () => {
    render(<AdminPerformerPanel profileId="p1" collectingFor="team" />)
    expect(screen.queryByRole('tab', { name: 'Song insights' })).not.toBeInTheDocument()
  })
})

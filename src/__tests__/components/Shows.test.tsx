import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { ShowCard } from '@/components/shows/ShowCard'
import { ShowsList } from '@/components/shows/ShowsList'
import { VenuePicker } from '@/components/shows/VenuePicker'

const api = vi.hoisted(() => ({
  current: vi.fn(), list: vi.fn(), tips: vi.fn(), startNew: vi.fn(), end: vi.fn(), update: vi.fn(), mergeIntoPrevious: vi.fn(), venues: vi.fn(), hideVenue: vi.fn()
}))
vi.mock('@/services/showApi', () => ({ showApi: api }))
const feedback = vi.hoisted(() => ({ toast: vi.fn(), confirm: vi.fn(async () => true) }))
vi.mock('@/components/ui/Feedback', () => ({ useFeedback: () => feedback, FeedbackProvider: ({ children }: any) => children }))

const show = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: null, venueName: null, startedAt: '2026-11-07T21:00:00', endedAt: '2026-11-08T01:20:00', isLive: true,
  tipCount: 4, gross: 135, waitingGross: 0, fees: 10, youKeep: 125, refundedCount: 0, refundedGross: 0, ...over
})

beforeEach(() => {
  Object.values(api).forEach(f => f.mockReset())
  feedback.toast.mockClear()
  feedback.confirm.mockClear().mockResolvedValue(true)
  api.venues.mockResolvedValue({ data: { venues: ["Joe's Bar", 'The Tap Room'] } })
})

describe('ShowCard', () => {
  it('shows what this show has made so far, across midnight', async () => {
    api.current.mockResolvedValue({ data: { show: show() } })
    render(<ShowCard />)

    expect(await screen.findByText('This show')).toBeInTheDocument()
    expect(screen.getByTestId('show-total')).toHaveTextContent('$135.00')
    expect(screen.getByText(/4 tips, before fees · You keep \$125\.00/)).toBeInTheDocument()
    expect(screen.getByText('Live')).toBeInTheDocument()
  })

  it('hides "You keep" while tips are waiting to be charged, so $9 beside $190 does not read as a loss', async () => {
    api.current.mockResolvedValue({ data: { show: show({ gross: 190, tipCount: 7, waitingGross: 180, youKeep: 9 }) } })
    render(<ShowCard />)

    expect(await screen.findByTestId('show-total')).toHaveTextContent('$190.00')
    expect(screen.getByText('7 tips, before fees')).toBeInTheDocument()
    expect(screen.queryByText(/You keep/)).not.toBeInTheDocument()
    expect(screen.getByText(/\$180\.00 is waiting to be charged/)).toBeInTheDocument()
  })

  it('opens the show’s tips from the card, where a refund can be asked for', async () => {
    api.current.mockResolvedValue({ data: { show: show() } })
    api.list.mockResolvedValue({ data: { shows: [show()] } })
    api.tips.mockResolvedValue({ data: { tips: [{ id: 't1', createdAt: new Date().toISOString(), amount: 50, status: 'processed', hasSongRequest: false }] } })
    render(<ShowCard />)

    fireEvent.click(await screen.findByRole('button', { name: 'Tips' }))

    expect(await screen.findByRole('list', { name: 'Tips in this show' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Request refund' })).toBeInTheDocument()
  })

  it('says how many different people tipped, and how many had tipped before', async () => {
    api.current.mockResolvedValue({ data: { show: show({ tipperCount: 5, returningTipperCount: 2 }) } })
    render(<ShowCard />)
    expect(await screen.findByText(/5 tippers · 2 had tipped you before/)).toBeInTheDocument()
  })

  it('names refunded tips and says they are not counted', async () => {
    api.current.mockResolvedValue({ data: { show: show({ refundedCount: 2, refundedGross: 200 }) } })
    render(<ShowCard />)
    expect(await screen.findByText(/2 tips \(\$200\.00\) refunded to the tipper and not counted/)).toBeInTheDocument()
  })

  it('starts a new show at $0 only after the performer confirms', async () => {
    api.current.mockResolvedValue({ data: { show: show() } })
    api.startNew.mockResolvedValue({ data: show({ id: 's2', tipCount: 0, gross: 0, youKeep: 0 }) })
    render(<ShowCard />)

    fireEvent.click(await screen.findByRole('button', { name: 'New show' }))

    await waitFor(() => expect(feedback.confirm).toHaveBeenCalled())
    expect(await screen.findByText('$0.00')).toBeInTheDocument()
  })

  it('does not start a new show when the performer cancels', async () => {
    api.current.mockResolvedValue({ data: { show: show() } })
    feedback.confirm.mockResolvedValue(false)
    render(<ShowCard />)

    fireEvent.click(await screen.findByRole('button', { name: 'New show' }))

    await waitFor(() => expect(feedback.confirm).toHaveBeenCalled())
    expect(api.startNew).not.toHaveBeenCalled()
  })

  it('offers a first show when there is none yet', async () => {
    api.current.mockResolvedValue({ data: { show: null } })
    render(<ShowCard />)
    expect(await screen.findByRole('button', { name: 'Start a show' })).toBeInTheDocument()
  })

  it('picks a venue from the recent places in one tap', async () => {
    api.current.mockResolvedValue({ data: { show: show() } })
    api.update.mockResolvedValue({ data: show({ venueName: "Joe's Bar" }) })
    render(<ShowCard />)

    fireEvent.click(await screen.findByRole('button', { name: 'Add where you’re playing' }))
    fireEvent.click(await screen.findByRole('button', { name: "Joe's Bar" }))

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('s1', { name: null, venueName: "Joe's Bar" }))
    expect(await screen.findByRole('button', { name: "Joe's Bar" })).toBeInTheDocument()
  })
})

describe('VenuePicker', () => {
  it('adds a typed place that is not in the list, and searches the ones that are', async () => {
    const onPick = vi.fn()
    render(<VenuePicker open current={null} onPick={onPick} onClose={() => {}} />)
    await screen.findByRole('button', { name: "Joe's Bar" })

    fireEvent.change(screen.getByLabelText('Search or add a place'), { target: { value: 'tap' } })
    expect(screen.queryByRole('button', { name: "Joe's Bar" })).toBeNull()
    expect(screen.getByRole('button', { name: 'The Tap Room' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Search or add a place'), { target: { value: 'Blue Note' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add “Blue Note”' }))
    expect(onPick).toHaveBeenCalledWith('Blue Note')
  })

  it('lists five places at a time with Previous and Next, and the last place is reachable', async () => {
    const places = Array.from({ length: 12 }, (_, i) => `Place ${i + 1}`)
    api.venues.mockResolvedValue({ data: { venues: places } })
    render(<VenuePicker open current={null} onPick={vi.fn()} onClose={() => {}} />)

    await screen.findByRole('button', { name: 'Place 1' })
    expect(screen.getByRole('button', { name: 'Place 5' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Place 6' })).toBeNull()
    expect(screen.getByText('1–5 of 12')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('button', { name: 'Place 6' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('11–12 of 12')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Place 12' })).toBeInTheDocument() // the last one
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('searching lists only the matching places, across all pages, and offers to add when nothing matches', async () => {
    const places = Array.from({ length: 12 }, (_, i) => `Place ${i + 1}`)
    api.venues.mockResolvedValue({ data: { venues: places } })
    render(<VenuePicker open current={null} onPick={vi.fn()} onClose={() => {}} />)
    await screen.findByRole('button', { name: 'Place 1' })

    // "12" is on the third page, but a search finds it straight away
    fireEvent.change(screen.getByLabelText('Search or add a place'), { target: { value: '12' } })
    expect(screen.getByRole('button', { name: 'Place 12' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Place 1' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()

    fireEvent.change(screen.getByLabelText('Search or add a place'), { target: { value: 'Blue Note' } })
    expect(screen.getByText('No saved place matches. You can add it above.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add “Blue Note”' })).toBeInTheDocument()
  })

  it('has a visible Remove on every saved place, which asks first and then takes it off the list only', async () => {
    api.hideVenue.mockResolvedValue({ data: { removed: true } })
    const onPick = vi.fn()
    render(<VenuePicker open current={null} onPick={onPick} onClose={() => {}} />)
    await screen.findByRole('button', { name: "Joe's Bar" })

    fireEvent.click(screen.getByRole('button', { name: "Remove Joe's Bar from my places" }))
    await waitFor(() => expect(api.hideVenue).toHaveBeenCalledWith("Joe's Bar"))
    expect(feedback.confirm).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger', body: expect.stringContaining('Shows that used it keep it') }))
    await waitFor(() => expect(screen.queryByRole('button', { name: "Joe's Bar" })).toBeNull())
    expect(screen.getByRole('button', { name: 'The Tap Room' })).toBeInTheDocument()
    // no show is changed: nothing is picked and no show is updated
    expect(onPick).not.toHaveBeenCalled()
    expect(api.update).not.toHaveBeenCalled()
  })

  it('turns off the browser\'s own saved-entries dropdown, since the picker lists the places itself', async () => {
    render(<VenuePicker open current={null} onPick={vi.fn()} onClose={() => {}} />)
    await screen.findByRole('button', { name: "Joe's Bar" })
    expect(screen.getByLabelText('Search or add a place')).toHaveAttribute('autocomplete', 'off')
  })

  it('keeps the place when the person says no', async () => {
    feedback.confirm.mockResolvedValue(false)
    render(<VenuePicker open current={null} onPick={vi.fn()} onClose={() => {}} />)
    await screen.findByRole('button', { name: "Joe's Bar" })

    fireEvent.click(screen.getByRole('button', { name: "Remove Joe's Bar from my places" }))
    await waitFor(() => expect(feedback.confirm).toHaveBeenCalled())
    expect(api.hideVenue).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: "Joe's Bar" })).toBeInTheDocument()
  })

  it('tells the person when the place could not be removed, and keeps it listed', async () => {
    api.hideVenue.mockResolvedValue({ error: 'nope' })
    render(<VenuePicker open current={null} onPick={vi.fn()} onClose={() => {}} />)
    await screen.findByRole('button', { name: "Joe's Bar" })

    fireEvent.click(screen.getByRole('button', { name: "Remove Joe's Bar from my places" }))
    await waitFor(() => expect(feedback.toast).toHaveBeenCalledWith('Could not remove that place. Please try again.', 'error'))
    expect(screen.getByRole('button', { name: "Joe's Bar" })).toBeInTheDocument()
  })

  it('edits the place on this show: the name goes into the field and Save replaces it for this show', async () => {
    const onPick = vi.fn()
    render(<VenuePicker open current="Joes Bar" onPick={onPick} onClose={() => {}} />)
    await screen.findByText('At this show')

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const field = screen.getByLabelText('Search or add a place') as HTMLInputElement
    expect(field.value).toBe('Joes Bar')
    fireEvent.change(field, { target: { value: "Joe's Bar" } })
    fireEvent.click(screen.getByRole('button', { name: 'Save “Joe\'s Bar” for this show' }))
    expect(onPick).toHaveBeenCalledWith("Joe's Bar")
    expect(api.hideVenue).not.toHaveBeenCalled()
  })

  it('can remove the place', async () => {
    const onPick = vi.fn()
    render(<VenuePicker open current="Joe's Bar" onPick={onPick} onClose={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Remove the place' }))
    expect(onPick).toHaveBeenCalledWith(null)
  })
})

describe('ShowsList', () => {
  const list = (shows: unknown[], total = shows.length) => ({ data: { shows, total, page: 1, pageSize: 20 } })

  it('lists each show with its own total, newest first', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', gross: 135 }), show({ id: 'b', isLive: false, startedAt: '2026-11-06T21:00:00', endedAt: '2026-11-06T23:30:00', gross: 80, tipCount: 2, venueName: "Joe's Bar" })]))
    render(<ShowsList />)

    expect(await screen.findByText('2 shows')).toBeInTheDocument()
    expect(screen.getByText('$135.00')).toBeInTheDocument()
    expect(screen.getByText('$80.00')).toBeInTheDocument()
    expect(screen.getByText(/Joe's Bar/)).toBeInTheDocument()
  })

  it('shows refunded tips on the show but not in its total', async () => {
    api.list.mockResolvedValue(list([show({ isLive: false, refundedCount: 1, refundedGross: 100 })]))
    render(<ShowsList />)
    expect(await screen.findByText(/1 tip \(\$100\.00\) refunded to the tipper and not counted/)).toBeInTheDocument()
  })

  it('opens a show’s tips when the row is tapped, with the rarer actions kept in the menu', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', isLive: false })]))
    api.tips.mockResolvedValue({ data: { tips: [{ id: 't1', createdAt: new Date().toISOString(), amount: 50, status: 'processed', hasSongRequest: false }] } })
    render(<ShowsList />)

    // No row of repeated text links any more
    await screen.findByRole('button', { name: /See the tips for/ })
    expect(screen.queryByRole('button', { name: 'Split' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Name and place' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /See the tips for/ }))
    expect(await screen.findByRole('list', { name: 'Tips in this show' })).toBeInTheDocument()
  })

  it('keeps End show visible only on the live show', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', isLive: true }), show({ id: 'b', isLive: false })]))
    render(<ShowsList />)
    await screen.findAllByRole('button', { name: /See the tips for/ })
    expect(screen.getAllByRole('button', { name: 'End show' })).toHaveLength(1)
  })

  it('joins a show to the one before only after confirming', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', isLive: false }), show({ id: 'b', isLive: false })]))
    api.mergeIntoPrevious.mockResolvedValue({ data: show() })
    render(<ShowsList />)

    fireEvent.click((await screen.findAllByRole('button', { name: /More actions for/ }))[0])
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Join with the show before' }))

    await waitFor(() => expect(api.mergeIntoPrevious).toHaveBeenCalledWith('a'))
    expect(feedback.confirm).toHaveBeenCalled()
  })

  it('does not offer to join the very first show', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', isLive: false }), show({ id: 'b', isLive: false })]))
    render(<ShowsList />)
    const menus = await screen.findAllByRole('button', { name: /More actions for/ })
    fireEvent.click(menus[0])
    expect(screen.getAllByRole('menuitem', { name: 'Join with the show before' })).toHaveLength(1)
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(menus[1]) // the very first show has nothing before it
    expect(screen.queryByRole('menuitem', { name: 'Join with the show before' })).toBeNull()
  })

  it('renames a show; an empty name goes back to the default', async () => {
    api.list.mockResolvedValue(list([show({ id: 'a', isLive: false })]))
    api.update.mockResolvedValue({ data: show() })
    render(<ShowsList />)

    fireEvent.click(await screen.findByRole('button', { name: /More actions for/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename or add a place' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: "Friday at Joe's" } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('a', { name: "Friday at Joe's", venueName: null }))
  })

  it('shows a calm empty state before the first show', async () => {
    api.list.mockResolvedValue(list([]))
    render(<ShowsList />)
    expect(await screen.findByText('No shows yet')).toBeInTheDocument()
  })
})

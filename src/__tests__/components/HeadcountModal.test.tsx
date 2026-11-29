import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { HeadcountModal } from '@/components/shows/HeadcountModal'
import { AccountTermsProvider } from '@/utils/accountTermsContext'
import { FeedbackProvider } from '@/components/ui/Feedback'
import { showApi, type ShowSummary } from '@/services/showApi'
import { sharePerPerson } from '@/utils/tipShare'

vi.mock('@/services/showApi', async () => {
  const actual = await vi.importActual<any>('@/services/showApi')
  return { ...actual, showApi: { end: vi.fn(), setWorkers: vi.fn() } }
})

const day = (over: Partial<ShowSummary> = {}): ShowSummary => ({
  id: 's1', name: null, venueName: null, startedAt: '2026-11-20T15:00:00Z', endedAt: '2026-11-20T20:00:00Z', isLive: true,
  tipCount: 12, gross: 100, waitingGross: 0, fees: 10, youKeep: 90, refundedCount: 0, refundedGross: 0, ...over
})

const renderIt = (show: ShowSummary | null, ending: boolean, onSaved = vi.fn()) =>
  render(
    <FeedbackProvider>
      <AccountTermsProvider collectingFor="team">
        <HeadcountModal show={show} ending={ending} onClose={() => {}} onSaved={onSaved} />
      </AccountTermsProvider>
    </FeedbackProvider>
  )

describe('sharePerPerson', () => {
  it('rounds down to the cent and needs a headcount', () => {
    expect(sharePerPerson(100, 3)).toBe(33.33)
    expect(sharePerPerson(90, 3)).toBe(30)
    expect(sharePerPerson(90, 0)).toBeNull()
    expect(sharePerPerson(90, null)).toBeNull()
  })
})

describe('HeadcountModal (business)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows each person’s equal share as the number is typed, and disables Save until it is valid', async () => {
    renderIt(day(), true)
    const save = screen.getByRole('button', { name: 'End service day' })
    expect(save).toBeDisabled()
    await userEvent.type(screen.getByLabelText('How many people worked?'), '4')
    expect(screen.getByTestId('share-each')).toHaveTextContent('4 people')
    expect(screen.getByTestId('share-each')).toHaveTextContent('$22.50 each')
    expect(save).toBeEnabled()
  })

  it('ends the service day and then saves the headcount', async () => {
    ;(showApi.end as any).mockResolvedValue({ data: day({ isLive: false }) })
    ;(showApi.setWorkers as any).mockResolvedValue({ data: day({ isLive: false, workerCount: 3, sharePerPerson: 30 }) })
    const onSaved = vi.fn()
    renderIt(day(), true, onSaved)
    await userEvent.type(screen.getByLabelText('How many people worked?'), '3')
    await userEvent.click(screen.getByRole('button', { name: 'End service day' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(showApi.end).toHaveBeenCalledWith('s1')
    expect(showApi.setWorkers).toHaveBeenCalledWith('s1', 3)
    expect(onSaved.mock.calls[0][0].sharePerPerson).toBe(30)
  })

  it('does not end the day twice when only changing the headcount', async () => {
    ;(showApi.setWorkers as any).mockResolvedValue({ data: day({ isLive: false, workerCount: 5, sharePerPerson: 18 }) })
    renderIt(day({ isLive: false, workerCount: 3 }), false)
    expect(screen.getByRole('spinbutton')).toHaveValue(3)
    await userEvent.clear(screen.getByRole('spinbutton'))
    await userEvent.type(screen.getByRole('spinbutton'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(showApi.setWorkers).toHaveBeenCalledWith('s1', 5))
    expect(showApi.end).not.toHaveBeenCalled()
  })

  it('says nothing is in the share for tips not charged yet', () => {
    renderIt(day({ waitingGross: 20 }), true)
    expect(screen.getByText(/has not been charged yet/)).toBeInTheDocument()
  })
})

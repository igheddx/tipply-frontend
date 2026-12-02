import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { TermsText, parseTerms } from '@/components/terms/TermsText'
import { TermsScreen } from '@/components/terms/TermsScreen'
import { TermsGate, resetTermsCheck } from '@/components/terms/TermsGate'
import { AdminTerms } from '@/components/terms/AdminTerms'
import { FeedbackProvider } from '@/components/ui'
import type { TermsReportRow, TermsStatus } from '@/services/termsApi'

const api = vi.hoisted(() => ({
  current: vi.fn(), status: vi.fn(), accept: vi.fn(), adminVersions: vi.fn(), adminCurrent: vi.fn(), adminReport: vi.fn(), publish: vi.fn()
}))
vi.mock('@/services/termsApi', async () => {
  const real = await vi.importActual<typeof import('@/services/termsApi')>('@/services/termsApi')
  return { ...real, termsApi: api }
})

const terms = (version = '1.0') => ({
  version, effectiveDate: '2026-12-02T00:00:00Z', summary: ['Performers pay a flat 10%.', 'You pay your own taxes.'],
  body: '# Terms of Service\n\nWelcome to **Tipwave**.\n\n## 1. Fees\n\n- Performers: 10%\n- Never more than 10%\n\n---\n\nThe end.'
})
const required = (over: Partial<TermsStatus> = {}): TermsStatus => ({ required: true, current: terms(), acceptedVersion: null, acceptedAt: null, ...over })

describe('the text of the terms', () => {
  it('turns headings, lists, bold and paragraphs into elements', () => {
    render(<TermsText body={terms().body} />)
    expect(screen.getByRole('heading', { name: 'Terms of Service' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '1. Fees' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map(l => l.textContent)).toEqual(['Performers: 10%', 'Never more than 10%'])
    expect(screen.getByText('Tipwave').tagName).toBe('STRONG')
    expect(screen.getByText('The end.')).toBeInTheDocument()
  })

  it('shows anything that looks like HTML as plain text, never as code', () => {
    const { container } = render(<TermsText body={'A line with <script>alert(1)</script> and <img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('<script>alert(1)</script>')
  })

  it('keeps the line breaks of an address block', () => {
    expect(parseTerms('**Tipwave**\n2001 Ridge Way\nAustin')).toEqual([{ kind: 'p', text: '**Tipwave**\n2001 Ridge Way\nAustin' }])
  })
})

describe('the terms screen', () => {
  const setup = (status = required()) => {
    const onAgreed = vi.fn(); const onSignOut = vi.fn()
    render(<TermsScreen status={status} onAgreed={onAgreed} onSignOut={onSignOut} />)
    return { onAgreed, onSignOut }
  }
  beforeEach(() => Object.values(api).forEach(f => f.mockReset()))

  it('shows the short version first, with the full text one tap away', () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Please review and agree to our terms' })).toBeInTheDocument()
    expect(screen.getByText(/Version 1.0 · effective December 2, 2026/)).toBeInTheDocument()
    expect(screen.getByText('Performers pay a flat 10%.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Full terms of service' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Read the full terms' }))
    expect(within(screen.getByRole('region', { name: 'Full terms of service' })).getByRole('heading', { name: '1. Fees' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hide the full terms' }))
    expect(screen.queryByRole('region', { name: 'Full terms of service' })).toBeNull()
  })

  it('says the terms were updated to someone who agreed to an earlier version', () => {
    setup(required({ acceptedVersion: '0.9' }))
    expect(screen.getByRole('heading', { name: 'Our terms have been updated' })).toBeInTheDocument()
  })

  it('nothing is ticked for them: the button waits for the tick, then records the agreement', async () => {
    api.accept.mockResolvedValue({ data: { required: false } })
    const { onAgreed } = setup()
    const button = screen.getByRole('button', { name: 'Agree and continue' })
    const tick = screen.getByRole('checkbox', { name: /I have read and agree to the Tipwave Terms of Service \(version 1.0\)/ })
    expect(tick).not.toBeChecked()
    expect(button).toBeDisabled()

    fireEvent.click(tick)
    expect(button).toBeEnabled()
    fireEvent.click(button)

    await waitFor(() => expect(onAgreed).toHaveBeenCalled())
    expect(api.accept).toHaveBeenCalledWith('1.0')
  })

  it('shows the newest terms and asks again when they changed while the screen was open', async () => {
    api.accept.mockResolvedValue({ error: 'changed' })
    api.status.mockResolvedValue({ data: required({ current: terms('2.0') }) })
    const { onAgreed } = setup()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('These terms were just updated')
    expect(screen.getByText(/Version 2.0/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(onAgreed).not.toHaveBeenCalled()
  })

  it('says so when the agreement could not be saved, and lets them try again', async () => {
    api.accept.mockResolvedValue({ error: 'down' })
    api.status.mockResolvedValue({ data: required() })
    const { onAgreed } = setup()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('could not save your agreement')
    expect(onAgreed).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Agree and continue' })).toBeEnabled()
  })

  it('lets them sign out instead', () => {
    const { onSignOut } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out instead' }))
    expect(onSignOut).toHaveBeenCalled()
  })
})

describe('the gate in front of the portal', () => {
  const open = () => render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<TermsGate><p>THE PORTAL</p></TermsGate>} />
        <Route path="/login" element={<p>LOGIN</p>} />
      </Routes>
    </MemoryRouter>
  )
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset())
    resetTermsCheck()
    localStorage.getItem = vi.fn((k: string) => (k === 'token' ? 'tok-1' : null))
  })

  it('holds the portal back until the terms are agreed to, then lets them in', async () => {
    api.status.mockResolvedValue({ data: required() })
    api.accept.mockResolvedValue({ data: { required: false } })
    open()

    expect(await screen.findByRole('heading', { name: 'Please review and agree to our terms' })).toBeInTheDocument()
    expect(screen.queryByText('THE PORTAL')).toBeNull()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Agree and continue' }))
    expect(await screen.findByText('THE PORTAL')).toBeInTheDocument()
  })

  it('goes straight through when nothing is required, and does not ask again on the next page', async () => {
    api.status.mockResolvedValue({ data: { required: false, current: terms(), acceptedVersion: '1.0', acceptedAt: '2026-12-02T10:00:00Z' } })
    const first = open()
    expect(await screen.findByText('THE PORTAL')).toBeInTheDocument()
    first.unmount()
    open()
    expect(await screen.findByText('THE PORTAL')).toBeInTheDocument()
    expect(api.status).toHaveBeenCalledTimes(1)
  })

  it('does not lock anyone out when the check itself cannot be made', async () => {
    api.status.mockRejectedValue(new Error('network'))
    open()
    expect(await screen.findByText('THE PORTAL')).toBeInTheDocument()
  })

  it('signing out from the terms screen leaves for the sign-in page', async () => {
    api.status.mockResolvedValue({ data: required() })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out instead' }))
    expect(await screen.findByText('LOGIN')).toBeInTheDocument()
  })
})

describe('the admin report', () => {
  const person = (i: number): TermsReportRow => ({
    profileId: `id-${i}`, name: `Person ${String(i).padStart(3, '0')}`, email: `p${i}@x.test`, accountKind: i % 2 ? 'Service pro' : 'Performer',
    acceptedVersion: i % 3 === 0 ? null : '1.0', acceptedAt: i % 3 === 0 ? null : '2026-12-02T15:30:00Z', source: i % 3 === 0 ? null : 'signup', upToDate: i % 3 !== 0
  })
  const everyone = Array.from({ length: 120 }, (_, i) => person(i))
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset())
    api.adminVersions.mockResolvedValue({ data: [{ version: '1.0', effectiveDate: '2026-12-02T00:00:00Z', publishedAt: '2026-12-02T12:00:00Z', isCurrent: true, agreed: 80 }] })
    api.adminReport.mockImplementation(async (filter: string, _search: string, skip: number, take = 50) => ({
      data: { currentVersion: '1.0', total: everyone.length, accounts: everyone.length, upToDate: 80, rows: everyone.slice(skip, skip + take) }
    }))
  })

  it('lists each account with its version, the date and time, and where it agreed', async () => {
    render(<AdminTerms />)
    expect(await screen.findByText('Person 001')).toBeInTheDocument()
    const row = screen.getByText('Person 001').closest('tr')!
    expect(within(row).getByText('Service pro')).toBeInTheDocument()
    expect(within(row).getByText('1.0')).toBeInTheDocument()
    expect(within(row).getByText(/Dec 2, 2026/)).toBeInTheDocument()
    expect(within(row).getByText('At sign-up')).toBeInTheDocument()
    expect(within(screen.getByText('Person 000').closest('tr')!).getByText('Not yet')).toBeInTheDocument()
    expect(screen.getByText('Showing 50 of 120')).toBeInTheDocument()
    expect(screen.getByText('80 of 120')).toBeInTheDocument()
  })

  it('pages: more than one page is reachable and the last account appears', async () => {
    render(<AdminTerms />)
    await screen.findByText('Person 049')
    expect(screen.queryByText('Person 050')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show 50 more' }))
    await screen.findByText('Person 099')
    fireEvent.click(screen.getByRole('button', { name: 'Show 20 more' }))
    expect(await screen.findByText('Person 119')).toBeInTheDocument()
    expect(screen.getByText('Showing 120 of 120')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /more$/ })).toBeNull()
  })

  it('asks for only the people who have not agreed yet', async () => {
    render(<AdminTerms />)
    await screen.findByText('Person 001')
    fireEvent.click(screen.getByRole('tab', { name: 'Not yet' }))
    await waitFor(() => expect(api.adminReport).toHaveBeenCalledWith('outstanding', '', 0))
  })

  const openPublish = async () => {
    api.adminCurrent.mockResolvedValue({ data: terms() })
    api.publish.mockResolvedValue({ data: terms('1.1') })
    render(<FeedbackProvider><AdminTerms /></FeedbackProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Publish a new version' }))
    const dialog = await screen.findByRole('dialog', { name: 'Publish a new version' })
    // It starts from the current text
    await waitFor(() => expect((within(dialog).getByLabelText(/Full text/) as HTMLTextAreaElement).value).toContain('Welcome to **Tipwave**'))
    fireEvent.change(within(dialog).getByLabelText(/Version name/), { target: { value: '1.1' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }))
    return screen.findByRole('dialog', { name: 'Publish version 1.1?' })
  }

  it('shows the versions with how many agreed to each', async () => {
    render(<AdminTerms />)
    expect(await screen.findByText('Version 1.0')).toBeInTheDocument()
    expect(screen.getByText(/80 agreed/)).toBeInTheDocument()
  })

  it('publishing names what will happen and sends nothing until it is confirmed', async () => {
    const confirmation = await openPublish()
    expect(confirmation).toHaveTextContent('will be asked to read and agree')
    expect(api.publish).not.toHaveBeenCalled()

    fireEvent.click(within(confirmation).getByRole('button', { name: 'Publish' }))
    await waitFor(() => expect(api.publish).toHaveBeenCalledTimes(1))
    expect(api.publish.mock.calls[0][0]).toMatchObject({ version: '1.1', summary: 'Performers pay a flat 10%.\nYou pay your own taxes.' })
    expect(api.publish.mock.calls[0][0].body).toContain('Welcome to **Tipwave**')
  })

  it('cancelling the confirmation publishes nothing', async () => {
    const confirmation = await openPublish()
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Publish version 1.1?' })).toBeNull())
    expect(api.publish).not.toHaveBeenCalled()
  })

  it('shows the server\'s reason when a version cannot be published', async () => {
    api.publish.mockReset()
    const confirmation = await openPublish()
    api.publish.mockResolvedValue({ error: 'That version name is already used.' })
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Publish' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already used')
  })
})

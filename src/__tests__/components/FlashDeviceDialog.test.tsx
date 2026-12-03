import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'

const api = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/services/api', () => ({ apiService: api, default: api }))

import { FlashDeviceDialog } from '@/components/devices/FlashDeviceDialog'

const target = { id: 'dev-1', name: 'tpy-prot3-001' }
const open = (over: Partial<React.ComponentProps<typeof FlashDeviceDialog>> = {}) => {
  const onClose = vi.fn(); const onConfirmed = vi.fn()
  render(<FlashDeviceDialog target={target} onClose={onClose} onConfirmed={onConfirmed} {...over} />)
  return { onClose, onConfirmed }
}
const answerWith = (data: unknown, error?: string) => api.post.mockResolvedValue({ data, error })

describe('Test the light', () => {
  beforeEach(() => api.post.mockReset())

  it('says what will happen and that nothing is charged, and shows nothing when closed', () => {
    open()
    expect(screen.getByRole('dialog', { name: 'Test the light' })).toHaveTextContent('We\'ll flash tpy-prot3-001 now')
    expect(screen.getByRole('dialog')).toHaveTextContent('nothing is charged')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('renders nothing without a device', () => {
    const { container } = render(<FlashDeviceDialog target={null} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('flashes the device, then asks whether it lit up', async () => {
    answerWith({ status: 'sent', lightSent: true })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Flash my device' }))

    expect(await screen.findByText('Did your device light up?')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/api/devices/dev-1/flash', {})
  })

  it('"Yes" confirms and closes', async () => {
    answerWith({ status: 'sent' })
    const { onClose, onConfirmed } = open()
    fireEvent.click(screen.getByRole('button', { name: 'Flash my device' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Yes, it lit up' }))

    expect(onConfirmed).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('"No" points at the serial number first, then power and the connection, and offers another try', async () => {
    answerWith({ status: 'sent' })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Flash my device' }))
    fireEvent.click(await screen.findByRole('button', { name: 'No, nothing happened' }))

    const help = screen.getByRole('dialog')
    expect(help).toHaveTextContent('The serial number')
    expect(help).toHaveTextContent('remove this device and add it again with the right serial number')
    expect(help).toHaveTextContent('A blinking light means it has no connection')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()

    answerWith({ status: 'sent' })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Did your device light up?')).toBeInTheDocument()
  })

  it.each([
    ['paused', { status: 'paused' }, /paused, so it won't light up/],
    ['unreachable', { status: 'not_sent' }, /couldn't reach the device/],
    ['gone', { status: 'device_not_found' }, /isn't on your account any more/]
  ])('says what is wrong when the answer is %s, and never asks "did it light up?"', async (_name, data, text) => {
    answerWith(data)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Flash my device' }))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByText('Did your device light up?')).toBeNull()
  })

  it('a failed request is reported, not shown as success', async () => {
    api.post.mockRejectedValue(new Error('network'))
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Flash my device' }))
    expect(await screen.findByText(/couldn't reach the device/)).toBeInTheDocument()

    api.post.mockResolvedValue({ error: 'server' })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('Did your device light up?')).toBeNull()
  })

  it('"Not now" closes without sending anything', () => {
    const { onClose } = open()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(onClose).toHaveBeenCalled()
    expect(api.post).not.toHaveBeenCalled()
  })
})

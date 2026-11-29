import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { TipLinkCard } from '@/components/TipLinkCard'

describe('TipLinkCard', () => {
  it('shows the link and its actions once there is one', () => {
    render(<TipLinkCard url="https://x/tip/abc" hasDevice onDownload={() => {}} onCopy={() => {}} />)
    expect(screen.getByTestId('tip-link-url')).toHaveTextContent('https://x/tip/abc')
    expect(screen.getByRole('button', { name: /Download QR code/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open tip page' })).toBeInTheDocument()
  })

  it('shows nothing to share while locked: no link, no QR, no copy', () => {
    const onFinish = vi.fn()
    render(<TipLinkCard url={null} hasDevice onDownload={() => {}} onCopy={() => {}} onFinishSetup={onFinish} />)
    expect(screen.getByTestId('tip-link-locked')).toBeInTheDocument()
    expect(screen.queryByTestId('tip-link-url')).toBeNull()
    expect(screen.queryByRole('button', { name: /Download QR code|Open tip page|Copy link/ })).toBeNull()
    screen.getByRole('button', { name: 'Finish payout set-up' }).click()
    expect(onFinish).toHaveBeenCalled()
  })
})

import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { TipLinkCard } from '@/components/TipLinkCard'

describe('TipLinkCard', () => {
  it('shows the link and its actions once there is one', () => {
    render(<TipLinkCard url="https://x/tip/abc" hasDevice onDownload={() => {}} onCopy={() => {}} />)
    expect(screen.getByTestId('tip-link-url')).toHaveTextContent('https://x/tip/abc')
    expect(screen.getByRole('button', { name: /Print QR code/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open tip page' })).toBeInTheDocument()
  })

  it('Print QR code is the filled main button by default (venue home), and quieter where Open Live is the main action', () => {
    const { rerender } = render(<TipLinkCard url="https://x/tip/abc" hasDevice onDownload={() => {}} onCopy={() => {}} />)
    const filled = screen.getByRole('button', { name: /Print QR code/ }).className
    rerender(<TipLinkCard url="https://x/tip/abc" hasDevice quietPrint onDownload={() => {}} onCopy={() => {}} />)
    const quiet = screen.getByRole('button', { name: /Print QR code/ }).className
    expect(filled).not.toBe(quiet)
    expect(filled).toContain('bg-brand')
    expect(quiet).not.toContain('bg-brand-700')
  })

  it('shows nothing to share while locked: no link, no QR, no copy', () => {
    const onFinish = vi.fn()
    render(<TipLinkCard url={null} hasDevice onDownload={() => {}} onCopy={() => {}} onFinishSetup={onFinish} />)
    expect(screen.getByTestId('tip-link-locked')).toBeInTheDocument()
    expect(screen.queryByTestId('tip-link-url')).toBeNull()
    expect(screen.queryByRole('button', { name: /Print QR code|Open tip page|Copy link/ })).toBeNull()
    screen.getByRole('button', { name: 'Set up payouts' }).click()
    expect(onFinish).toHaveBeenCalled()
  })
})

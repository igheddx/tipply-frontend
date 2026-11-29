import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Card } from '@/components/ui/Card'

describe('Card header', () => {
  it('lets wide actions wrap below the text instead of squeezing it', () => {
    render(<Card title="Phones" subtitle="A long explanation" actions={<button>7 days</button>} />)
    const header = screen.getByRole('heading', { name: 'Phones' }).closest('header')!
    expect(header.className).toContain('flex-wrap')
    expect(screen.getByRole('heading', { name: 'Phones' }).parentElement!.className).toContain('basis-48')
  })
})

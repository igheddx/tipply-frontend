import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi, describe, it, expect, afterEach } from 'vitest'
import Login from '@/pages/Login'

vi.mock('@/services/api', () => ({ apiService: {}, default: {} }))

const memoryStorage = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear()
  }
}

describe('Login after a session ended', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says the session ended, once', () => {
    const session = memoryStorage()
    session.setItem('session_ended', '1')
    vi.stubGlobal('sessionStorage', session)

    render(<MemoryRouter><Login /></MemoryRouter>)

    expect(screen.getByText('You were signed out')).toBeInTheDocument()
    expect(screen.getByText(/Your session ended, so we signed you out/)).toBeInTheDocument()
    expect(session.getItem('session_ended')).toBeNull() // not shown again on the next visit
  })

  it('shows nothing extra on a normal visit', () => {
    vi.stubGlobal('sessionStorage', memoryStorage())
    render(<MemoryRouter><Login /></MemoryRouter>)
    expect(screen.queryByText('You were signed out')).toBeNull()
  })
})

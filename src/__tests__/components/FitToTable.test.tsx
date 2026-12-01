import { render, screen } from '@testing-library/react'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { FitToTable } from '@/components/FitToTable'

afterEach(() => vi.restoreAllMocks())

describe('FitToTable', () => {
  it('is as wide as the visible part of the table and stays in view', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(308)
    render(<div className="ant-table-content"><FitToTable><span>Panel</span></FitToTable></div>)

    expect(screen.getByText('Panel').parentElement).toHaveStyle({ position: 'sticky', left: '16px', width: '276px' })
  })

  it('leaves the content alone outside a table', () => {
    render(<FitToTable><span>Panel</span></FitToTable>)
    expect(screen.getByText('Panel').parentElement?.getAttribute('style')).toBeNull()
  })
})

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** The space an expanded table cell leaves on each side of its content */
const CELL_PADDING = 16

/**
 * Keeps what opens under a table row as wide as the part of the table on screen, and in view while the table is
 * scrolled sideways. Without it, a wide table on a phone makes the opened panel just as wide.
 */
export function FitToTable({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number>()

  useLayoutEffect(() => {
    const scroller = ref.current?.closest<HTMLElement>('.ant-table-content, .ant-table-body')
    if (!scroller) return
    const measure = () => setWidth(scroller.clientWidth > 0 ? scroller.clientWidth - CELL_PADDING * 2 : undefined)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} style={width ? { position: 'sticky', left: CELL_PADDING, width } : undefined}>
      {children}
    </div>
  )
}

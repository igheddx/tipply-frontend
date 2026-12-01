export type TrendDirection = 'up' | 'down' | 'steady'

/** A trend needs this many shows to mean anything */
export const MIN_TREND_SHOWS = 3

/** Smaller changes than this per show read as "holding steady" */
const STEADY = 0.25

/** The straight line that best fits the counts (least squares), or null when there are too few shows. */
export function trendOf(counts: number[]): { line: number[]; perShow: number; direction: TrendDirection } | null {
  const n = counts.length
  if (n < MIN_TREND_SHOWS) return null
  const meanX = (n - 1) / 2
  const meanY = counts.reduce((sum, y) => sum + y, 0) / n
  let top = 0
  let bottom = 0
  counts.forEach((y, x) => {
    top += (x - meanX) * (y - meanY)
    bottom += (x - meanX) ** 2
  })
  const slope = top / bottom
  return {
    // A count cannot be below zero, so neither can the line
    line: counts.map((_, x) => Math.max(0, Math.round((meanY + slope * (x - meanX)) * 100) / 100)),
    perShow: Math.abs(Math.round(slope * 10) / 10),
    direction: slope >= STEADY ? 'up' : slope <= -STEADY ? 'down' : 'steady'
  }
}

export function trendText(counts: number[]): string {
  if (counts.length > 0 && counts.every(c => c === 0)) return 'No requests in these shows'
  const trend = trendOf(counts)
  if (!trend) return `A trend line appears after ${MIN_TREND_SHOWS} finished shows`
  if (trend.direction === 'steady') return 'Holding steady'
  return `Trending ${trend.direction}: about ${trend.perShow} ${trend.direction === 'up' ? 'more' : 'fewer'} per show`
}

/** A whole-number share that never rounds a part up to "100%" or down to "0%". */
export function shareText(part: number, whole: number): string {
  if (whole <= 0 || part <= 0) return '0%'
  if (part >= whole) return '100%'
  const value = Math.round((part / whole) * 100)
  return value < 1 ? '<1%' : value > 99 ? '99%' : `${value}%`
}

import type { ShowSummary } from '../services/showApi'

const dayLabel = (d: Date) =>
  `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
const timeLabel = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '')
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** The name shown when the performer has not chosen one: "Fri Nov 7 show", dated by when it started. */
export const defaultShowName = (show: Pick<ShowSummary, 'startedAt'>, unit = 'show') => `${dayLabel(new Date(show.startedAt))} ${unit}`

/**
 * What to call a show. The performer's own name wins. Otherwise it is "Fri Nov 7 show"; when other shows in the
 * same list started earlier the same day, this later one is numbered: "Fri Nov 7 show 2".
 */
export function showTitle(show: ShowSummary, all: ShowSummary[] = [], unit = 'show'): string {
  if (show.name) return show.name
  const start = new Date(show.startedAt)
  const earlierSameDay = all.filter(o => o.id !== show.id && !o.name && new Date(o.startedAt) < start && sameDay(new Date(o.startedAt), start)).length
  return earlierSameDay > 0 ? `${defaultShowName(show, unit)} ${earlierSameDay + 1}` : defaultShowName(show, unit)
}

/** The line under a show's name. A default name already says the day, so only a name the performer chose needs the date beside the times. */
export function showWhen(show: ShowSummary): string {
  const date = new Date(show.startedAt)
  const day = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  return show.name ? `${day} · ${showTimes(show)}` : showTimes(show)
}

/** "9 pm to 1:20 am", or "9 pm, still going" */
export function showTimes(show: ShowSummary): string {
  const start = new Date(show.startedAt)
  const end = new Date(show.endedAt)
  const startText = timeLabel(start)
  if (show.isLive) return `${startText} to now`
  const endText = timeLabel(end)
  return sameDay(start, end) ? `${startText} to ${endText}` : `${startText} to ${endText} the next day`
}

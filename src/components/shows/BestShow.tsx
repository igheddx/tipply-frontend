import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui'
import { BrandIcon } from '../icons/BrandIcons'
import { showApi, type BestShowResponse } from '../../services/showApi'
import { celebrate } from '../../utils/confetti'
import { isTestSite } from '../../utils/tipTheme'

const day = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })

// The celebration shows once per page visit, wherever the performer lands first (Home or Live)
let shownThisVisit = false

/** On the test site only, `?previewBest=1` plays the celebration with sample numbers, so it can be seen without a record night. Nothing is saved. */
const previewRequested = () =>
  typeof window !== 'undefined' && isTestSite() && new URLSearchParams(window.location.search).get('previewBest') === '1'

const PREVIEW: BestShowResponse = {
  best: { id: 'preview', name: null, venueName: 'Preview', startedAt: new Date().toISOString(), endedAt: new Date().toISOString(), gross: 430, tipCount: 31 },
  previousBest: 310,
  celebrate: true
}

function useBest(enabled: boolean) {
  const [data, setData] = useState<BestShowResponse | null>(null)
  useEffect(() => {
    if (previewRequested()) {
      setData(PREVIEW)
      return
    }
    if (!enabled) return
    let cancelled = false
    void showApi.best().then(res => {
      if (!cancelled && res.data && !res.error) setData(res.data as BestShowResponse)
    })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return data
}

/** A quiet badge that always shows the current record, until a better show takes it. Nothing until there is one. */
export function BestShowBadge({ enabled, session, format }: { enabled: boolean; session: string; format: (n: number) => string }) {
  const data = useBest(enabled)
  if (!data?.best) return null
  return (
    <div
      className="inline-flex max-w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-card"
      data-testid="best-show-badge"
      title={`${format(data.best.gross)} on ${day(data.best.startedAt)}`}
    >
      <BrandIcon name="trophy" size={24} />
      <span className="min-w-0 leading-tight">
        <span className="block text-xs font-semibold uppercase tracking-wider text-ink-500">Best {session}</span>
        <span className="block truncate text-base font-bold text-ink-900">
          {format(data.best.gross)} <span className="text-sm font-medium text-ink-500">· {day(data.best.startedAt)}</span>
        </span>
      </span>
    </div>
  )
}

/**
 * The first time the performer opens the portal (or Live) after a finished show that beat every earlier one: confetti and one friendly
 * message. It is remembered on the account, so it never repeats on another phone, and with reduced motion on there is no confetti.
 */
export function BestShowCelebration({ enabled, session, format }: { enabled: boolean; session: string; format: (n: number) => string }) {
  const data = useBest(enabled)
  const [open, setOpen] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (!data?.celebrate || !data.best || started.current || shownThisVisit) return
    started.current = true
    shownThisVisit = true
    setOpen(true)
    void celebrate()
    // Remembered as soon as it is shown, so a refresh does not play it again
    if (data.best.id !== 'preview') void showApi.bestCelebrated(data.best.id)
  }, [data])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (!open || !data?.best) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={`New best ${session}`}>
      <div className="absolute inset-0 bg-ink-900/50" onClick={() => setOpen(false)} aria-hidden />
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-8 text-center shadow-lift">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-50">
          <BrandIcon name="trophy" size={34} />
        </span>
        <h2 className="mt-4 text-2xl font-bold text-ink-900">New best {session}!</h2>
        <p className="mt-2 text-4xl font-black text-ink-900" data-testid="best-show-amount">
          {format(data.best.gross)}
        </p>
        <p className="mt-3 text-ink-700">
          {data.previousBest != null ? `Your best ${session} yet, up from ${format(data.previousBest)}.` : `Your best ${session} yet.`}
        </p>
        <p className="mt-1 text-sm text-ink-700">
          {day(data.best.startedAt)}
          {data.best.venueName ? ` · ${data.best.venueName}` : ''}
        </p>
        <div className="mt-6">
          <Button block size="lg" onClick={() => setOpen(false)}>
            Nice!
          </Button>
        </div>
      </div>
    </div>
  )
}

/** For tests: lets each test start as a fresh page visit */
export const resetBestShowVisit = () => {
  shownThisVisit = false
}

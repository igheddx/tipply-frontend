import { useEffect, useState } from 'react'
import { Button } from '../ui'
import { Modal } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { showApi } from '../../services/showApi'
import { useAccountTerms } from '../../utils/accountTermsContext'

interface Props {
  open: boolean
  current: string | null
  onPick: (venueName: string | null) => void
  onClose: () => void
  /** A place was removed from the list: shows that used it have changed, so the screen can reload them */
  onForgot?: () => void
}

/**
 * Choose where a show was played: one tap on a recent place, or type a new one. Always optional. Every saved place has its own
 * Remove button, and the place on this show can be removed from the box at the top, so a misspelling is easy to get rid of.
 */
export function VenuePicker({ open, current, onPick, onClose, onForgot }: Props) {
  const [venues, setVenues] = useState<string[]>([])
  const [typed, setTyped] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  const { confirm, toast } = useFeedback()

  useEffect(() => {
    if (!open) return
    setTyped('')
    let cancelled = false
    void showApi.venues().then(res => {
      if (!cancelled) setVenues(Array.isArray(res.data?.venues) ? res.data.venues : [])
    })
    return () => {
      cancelled = true
    }
  }, [open])

  // Takes the place off every show that used it (after asking), then drops it from the list
  const forget = async (name: string) => {
    const ok = await confirm({
      title: `Remove “${name}”?`,
      body: 'It will be taken off the shows that used it and leave your list of places. Your tips and totals are not changed.',
      confirmLabel: 'Remove place',
      tone: 'danger'
    })
    if (!ok) return
    setRemoving(name)
    const res = await showApi.forgetVenue(name)
    setRemoving(null)
    if (res.error) {
      toast('Could not remove that place. Please try again.', 'error')
      return
    }
    setVenues(list => list.filter(v => v.toLowerCase() !== name.toLowerCase()))
    onForgot?.()
    // The show being edited used it: it has no place now, so close and let the screen update
    if (current && current.toLowerCase() === name.toLowerCase()) onPick(null)
    else toast(`“${name}” removed`, 'success')
  }

  const t = useAccountTerms()
  const query = typed.trim().toLowerCase()
  const shown = query ? venues.filter(v => v.toLowerCase().includes(query)) : venues
  const exact = venues.some(v => v.toLowerCase() === query)

  return (
    <Modal open={open} title={t.whereTitle} onClose={onClose}>
      {current && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">At this show</div>
            <div className="truncate text-base font-bold text-ink-900">{current}</div>
          </div>
          <Button variant="danger" size="sm" icon="trash" onClick={() => onPick(null)}>
            Remove the place
          </Button>
        </div>
      )}
      <label className="block text-sm font-semibold text-ink-700" htmlFor="venue-typed">
        Search or add a place
      </label>
      <input
        id="venue-typed"
        value={typed}
        maxLength={100}
        onChange={e => setTyped(e.target.value)}
        placeholder="Joe's Bar"
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      {query && !exact && (
        <Button className="mt-3" block onClick={() => onPick(typed.trim())}>
          Add “{typed.trim()}”
        </Button>
      )}
      {shown.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
          {shown.map(v => (
            <li key={v} className="flex items-center">
              <button
                type="button"
                onClick={() => onPick(v)}
                className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-3 px-4 text-left text-base text-ink-900 hover:bg-slate-50"
              >
                <span className="truncate">{v}</span>
                {v === current && <span className="text-xs font-semibold text-brand-700">Current</span>}
              </button>
              <Button
                variant="ghost"
                size="sm"
                icon="trash"
                className="mr-2 shrink-0"
                loading={removing === v}
                aria-label={`Remove ${v} from my places`}
                onClick={() => void forget(v)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

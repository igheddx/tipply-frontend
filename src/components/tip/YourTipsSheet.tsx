import { useCallback, useEffect, useState } from 'react'
import { Button } from '../ui'
import { Modal } from '../ui/Modal'
import { tipperHistoryApi, type TipperHistoryItem } from '../../services/tipperHistoryApi'

const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const money = (n: number) => `$${Number.isInteger(n) ? n.toFixed(0) : n.toFixed(2)}`

/**
 * "Your tips": what this browser has tipped, newest first, with the song asked for. No sign-in: the browser's own anonymous id finds the
 * list, so a different phone or cleared browser starts a fresh one.
 */
export function YourTipsSheet({ open, userId, onClose }: { open: boolean; userId: string; onClose: () => void }) {
  const [items, setItems] = useState<TipperHistoryItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const load = useCallback(
    async (nextPage: number) => {
      if (!userId) return
      setLoading(true)
      setFailed(false)
      try {
        const data = await tipperHistoryApi.forTipper(userId, nextPage)
        setItems(prev => (nextPage === 1 ? data.items : [...prev, ...data.items]))
        setTotal(data.total)
        setPage(nextPage)
      } catch {
        setFailed(true)
      } finally {
        setLoading(false)
      }
    },
    [userId]
  )

  useEffect(() => {
    if (open) void load(1)
  }, [open, load])

  return (
    <Modal open={open} title="Your tips" onClose={onClose}>
      {failed && (
        <div className="py-4 text-center">
          <p className="text-sm text-red-700">We could not load your tips.</p>
          <Button className="mt-3" variant="secondary" onClick={() => void load(page)}>
            Try again
          </Button>
        </div>
      )}
      {!failed && loading && items.length === 0 && <p className="py-8 text-center text-sm text-ink-700">Loading your tips…</p>}
      {!failed && !loading && items.length === 0 && (
        <p className="py-8 text-center text-sm text-ink-700">Your tips will show here after you send one. They are kept for this phone’s browser.</p>
      )}
      {items.length > 0 && (
        <>
          <ul className="divide-y divide-slate-100">
            {items.map(t => (
              <li key={t.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-semibold text-ink-900">{t.performerName || 'Tip'}</span>
                  <span className="shrink-0 text-base font-bold text-ink-900">{money(t.amount)}</span>
                </div>
                {t.songTitle && (
                  <p className="mt-0.5 text-sm text-ink-700">
                    {t.songTitle}
                    {t.artist ? ` · ${t.artist}` : ''}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-ink-700">
                  {when(t.createdAt)}
                  {t.status === 'refunded' && ' · Refunded'}
                  {t.status === 'not_charged' && ' · Not charged'}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-center text-xs text-ink-700">
            Showing {items.length} of {total}
          </p>
          {items.length < total && (
            <div className="mt-2 text-center">
              <Button variant="secondary" loading={loading} onClick={() => void load(page + 1)}>
                Show more
              </Button>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}

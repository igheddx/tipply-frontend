import { useCallback, useEffect, useState } from 'react'
import { Banner, Button, Card, EmptyState, StatusChip } from '../ui'
import { Modal } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { AdminTipperBlock } from './AdminTipperBlock'
import { refundRequestApi, DEFAULT_REFUND_REASONS, type AdminDirectRefund, type AdminRefundRequest } from '../../services/refundRequestApi'
import { PhoneAlerts } from '../PhoneAlerts'
import { SectionLoader } from '../ui/SectionLoader'

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const reasonLabel = (key: string) => DEFAULT_REFUND_REASONS.find(r => r.key === key)?.label ?? 'Something else'

/**
 * Refund requests from performers. Nothing is refunded until the admin approves it here; approving runs the refund, tells the
 * performer (email and dashboard) and leaves the tipper's one-time message for their next visit.
 */
export function AdminRefunds({ onChanged }: { onChanged?: () => void }) {
  const { toast, confirm } = useFeedback()
  const [requests, setRequests] = useState<AdminRefundRequest[]>([])
  const [direct, setDirect] = useState<AdminDirectRefund[]>([])
  const [historyDays, setHistoryDays] = useState(30)
  // How many decided requests and direct refunds there are in all, against how many the list holds, so a long history says it was cut
  const [decidedTotal, setDecidedTotal] = useState(0)
  const [directTotal, setDirectTotal] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [declining, setDeclining] = useState<AdminRefundRequest | null>(null)
  const [declineReason, setDeclineReason] = useState('')

  const load = useCallback(async () => {
    const res = await refundRequestApi.adminList(false)
    if (res.error || !Array.isArray(res.data?.requests)) setFailed(true)
    else {
      setFailed(false)
      setRequests(res.data.requests)
      setDirect(Array.isArray(res.data.directRefunds) ? res.data.directRefunds : [])
      if (typeof res.data.historyDays === 'number') setHistoryDays(res.data.historyDays)
      setDecidedTotal(typeof res.data.decidedTotal === 'number' ? res.data.decidedTotal : 0)
      setDirectTotal(typeof res.data.directRefundsTotal === 'number' ? res.data.directRefundsTotal : 0)
    }
    setLoaded(true)
    onChanged?.()
  }, [onChanged])

  useEffect(() => {
    void load()
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 60000)
    return () => clearInterval(timer)
  }, [load])

  const approve = async (r: AdminRefundRequest) => {
    const ok = await confirm({
      title: `Refund ${money(r.amount)}?`,
      body: `${r.performerName}’s tip from ${when(r.tipAt)} is returned to the tipper. ${r.performerName} and the tipper are told. Stripe keeps its processing fee, so Tipwave absorbs it.`,
      confirmLabel: 'Approve and refund'
    })
    if (!ok) return
    setBusy(r.id)
    const res = await refundRequestApi.approve(r.id)
    setBusy(null)
    if (res.error) toast(res.error, 'error')
    else toast('Refund processed. The performer and the tipper have been told.', 'success')
    await load()
  }

  const decline = async () => {
    if (!declining) return
    setBusy(declining.id)
    const res = await refundRequestApi.decline(declining.id, declineReason.trim() || undefined)
    setBusy(null)
    if (res.error) {
      toast(res.error, 'error')
      return
    }
    toast('Declined. The performer has been told.', 'success')
    setDeclining(null)
    setDeclineReason('')
    await load()
  }

  const waiting = requests.filter(r => r.status === 'pending')
  // Everything that was decided or refunded recently, newest first: requests the admin handled, and refunds made directly
  type HistoryItem =
    | { kind: 'request'; id: string; at: string; request: AdminRefundRequest }
    | { kind: 'direct'; id: string; at: string; refund: AdminDirectRefund }
  const history: HistoryItem[] = [
    ...requests.filter(r => r.status !== 'pending').map(r => ({ kind: 'request' as const, id: r.id, at: r.decidedAt ?? r.requestedAt, request: r })),
    ...direct.map(d => ({ kind: 'direct' as const, id: d.tipId, at: d.refundedAt, refund: d }))
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())

  // Requests and direct refunds each come with their total; whatever the lists leave out is said out loud, never dropped quietly
  const decidedShown = requests.filter(r => r.status !== 'pending').length
  const cutBy = Math.max(0, decidedTotal - decidedShown) + Math.max(0, directTotal - direct.length)

  return (
    <div className="space-y-5">
      <PhoneAlerts />

      {failed && (
        <Banner tone="error" title="Could not load refund requests">
          Try again in a moment.
        </Banner>
      )}

      <Card title="Waiting for you" subtitle="Oldest first" flush>
        {!loaded ? (
          <SectionLoader label="Loading refund requests…" className="h-24" />
        ) : waiting.length === 0 ? (
          <EmptyState icon="coin" title="Nothing is waiting">
            Refund requests from performers appear here, and you get an email and a phone alert.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100 px-5 pb-2">
            {waiting.map(r => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base font-bold text-ink-900">{r.performerName}</div>
                    <div className="text-sm text-ink-500">
                      Tip from {when(r.tipAt)} · asked {when(r.requestedAt)}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-700">
                      <StatusChip kind="info" label={reasonLabel(r.reason)} />
                      <span>{r.hasSongRequest ? 'Song request' : 'Tip only'}</span>
                      {r.tipStatus !== 'processed' && <StatusChip kind="failed" label={`Tip is ${r.tipStatus}`} />}
                    </div>
                    {r.note && <p className="mt-2 text-sm text-ink-900">“{r.note}”</p>}
                    <div className="mt-3 max-w-xl">
                      <AdminTipperBlock tipId={r.tipId} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-ink-900">{money(r.amount)}</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button loading={busy === r.id} disabled={r.tipStatus !== 'processed'} onClick={() => approve(r)}>
                    Approve and refund
                  </Button>
                  <Button variant="secondary" disabled={busy === r.id} onClick={() => setDeclining(r)}>
                    Decline
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {history.length > 0 && (
        <Card
          title="Recently decided"
          subtitle={
            cutBy > 0
              ? `Showing the newest ${history.length} of ${history.length + cutBy} refunded or declined in the last ${historyDays} days`
              : `Everything refunded or declined in the last ${historyDays} days`
          }
          flush
        >
          <ul className="divide-y divide-slate-100 px-5 pb-2" aria-label="Recently decided">
            {history.map(item =>
              item.kind === 'request' ? (
                <li key={`r-${item.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
                  <span className="font-semibold text-ink-900">{item.request.performerName}</span>
                  <span className="text-ink-700">{money(item.request.amount)}</span>
                  <StatusChip kind={item.request.status === 'approved' ? 'paid' : 'offline'} label={item.request.status === 'approved' ? 'Refunded' : 'Declined'} />
                  <span className="text-ink-500">{item.request.status === 'approved' ? 'after a request' : ''}</span>
                  <span className="ml-auto text-ink-500">{when(item.at)}</span>
                  {item.request.status === 'declined' && item.request.declineReason && <span className="basis-full text-ink-500">{item.request.declineReason}</span>}
                </li>
              ) : (
                <li key={`d-${item.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
                  <span className="font-semibold text-ink-900">{item.refund.performerName}</span>
                  <span className="text-ink-700">{money(item.refund.amount)}</span>
                  <StatusChip kind="paid" label="Refunded" />
                  <span className="text-ink-500">by an admin, no request</span>
                  <span className="ml-auto text-ink-500">{when(item.at)}</span>
                </li>
              )
            )}
          </ul>
        </Card>
      )}

      <Modal
        open={!!declining}
        title="Decline this request?"
        onClose={() => setDeclining(null)}
        footer={
          <>
            <Button size="lg" block loading={busy === declining?.id} onClick={decline}>
              Decline
            </Button>
            <Button size="lg" block variant="ghost" onClick={() => setDeclining(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-700">
          {declining?.performerName} will get a kind email, and the tip stays as it is. You can add a reason they will see (optional).
        </p>
        <label className="sr-only" htmlFor="decline-reason">
          Reason
        </label>
        <textarea
          id="decline-reason"
          value={declineReason}
          maxLength={300}
          rows={3}
          onChange={e => setDeclineReason(e.target.value)}
          placeholder="For example: the tipper confirmed they meant to tip"
          className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-ink-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </Modal>
    </div>
  )
}

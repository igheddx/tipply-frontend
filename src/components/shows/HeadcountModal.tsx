import { useEffect, useState } from 'react'
import { Button } from '../ui'
import { Modal } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { showApi, type ShowSummary } from '../../services/showApi'
import { useAccountTerms } from '../../utils/accountTermsContext'
import { FeeBreakdown } from './FeeBreakdown'
import { sharePerPerson } from '../../utils/tipShare'

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

interface Props {
  /** The service day to end and/or share. Null keeps the dialog closed. */
  show: ShowSummary | null
  /** End the service day first (it is still going), then save the headcount */
  ending?: boolean
  onClose: () => void
  onSaved: (show: ShowSummary) => void
}

/**
 * For a business: how many people worked, with the equal share shown as the number is typed. Used to end a service day
 * and later, from the list, to enter or change the headcount.
 */
export function HeadcountModal({ show, ending = false, onClose, onSaved }: Props) {
  const { toast } = useFeedback()
  const t = useAccountTerms()
  const [count, setCount] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setCount(show?.workerCount ? String(show.workerCount) : '')
  }, [show])

  const n = Number.parseInt(count, 10)
  const valid = Number.isInteger(n) && n >= 1 && n <= 500
  const share = show && valid ? sharePerPerson(show.youKeep, n) : null

  const save = async () => {
    if (!show || !valid) return
    setSaving(true)
    let current = show
    if (ending && show.isLive) {
      const ended = await showApi.end(show.id)
      if (ended.error) {
        setSaving(false)
        toast(ended.error, 'error')
        return
      }
      current = ended.data
    }
    const res = await showApi.setWorkers(show.id, n)
    setSaving(false)
    if (res.error) {
      toast(res.error, 'error')
      return
    }
    toast(ending ? `${t.Session} ended` : 'Saved', 'success')
    onSaved(res.data ?? current)
  }

  return (
    <Modal
      open={!!show}
      title={ending ? `End this ${t.session}` : 'How many people worked?'}
      onClose={onClose}
      footer={
        <Button size="lg" block loading={saving} disabled={!valid} onClick={save}>
          {ending ? `End ${t.session}` : 'Save'}
        </Button>
      }
    >
      {show && (
        <>
          <label className="block text-sm font-semibold text-ink-700" htmlFor="worker-count">
            How many people worked?
          </label>
          <input
            id="worker-count"
            type="number"
            inputMode="numeric"
            min={1}
            max={500}
            value={count}
            onChange={e => setCount(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-ink-900 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <FeeBreakdown gross={show.gross} waiting={show.waitingGross} processing={show.processingFees ?? 0} platform={show.platformFees ?? 0} kept={show.youKeep} final={show.feesFinal !== false} />
          <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-ink-700" aria-live="polite">
            {share !== null ? (
              <div className="mt-1" data-testid="share-each">
                Shared equally among {n} {n === 1 ? 'person' : 'people'}: <strong className="text-ink-900">{money(share)} each</strong>
              </div>
            ) : (
              <div className="mt-1 text-ink-500">Enter a number from 1 to 500 to see each person’s share.</div>
            )}
          </div>
          {show.waitingGross > 0 && (
            <p className="mt-3 text-xs text-ink-500">{money(show.waitingGross)} has not been charged yet, so it is not in the share. Check again after it is charged.</p>
          )}
          {ending && <p className="mt-3 text-xs text-ink-500">We will email you a summary 24 hours after the {t.session} ends.</p>}
        </>
      )}
    </Modal>
  )
}

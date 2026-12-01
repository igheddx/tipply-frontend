const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

interface FeeBreakdownProps {
  /** Tips received in the service day, charged or not yet charged */
  gross: number
  /** Part of that not charged yet (its fees are not known until it is) */
  waiting: number
  /** Card processing fee taken out of the charged tips (charged by Stripe) */
  processing: number
  /** Tipwave's platform fee taken out of the charged tips (zero for a business by default) */
  platform: number
  /** What the account keeps from the charged tips */
  kept: number
  /** False while the card processing fee is still provisional; it becomes final by itself (Stripe settles it shortly after each charge) */
  final?: boolean
}

/**
 * Where the money went, line by line: what was tipped, what the card processor took, what Tipwave took, and what the account keeps.
 * The card processing fee is always shown on its own line, never folded into one "fees" number.
 */
export function FeeBreakdown({ gross, waiting, processing, platform, kept, final = true }: FeeBreakdownProps) {
  const charged = Math.max(0, gross - waiting)
  return (
    <div className="mt-4 rounded-xl border border-slate-200 p-4" data-testid="fee-breakdown">
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-700">Tips charged</dt>
          <dd className="font-semibold text-ink-900">{money(charged)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-700">Card processing fee <span className="text-ink-500">(charged by Stripe, the card processor)</span></dt>
          <dd className="shrink-0 font-semibold text-ink-900" data-testid="processing-fee">−{money(processing)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-700">Tipwave platform fee</dt>
          <dd className="shrink-0 font-semibold text-ink-900" data-testid="platform-fee">{platform > 0 ? `−${money(platform)}` : money(0)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-slate-200 pt-2">
          <dt className="font-semibold text-ink-900">Your team keeps</dt>
          <dd className="font-bold text-ink-900">{money(kept)}</dd>
        </div>
      </dl>
      {!final && (
        <p className="mt-2 text-xs font-semibold text-ink-700" data-testid="fee-pending">
          Final card processing fee pending: Stripe is still settling it, so this figure may change slightly. It updates by itself and is final once the service day has ended.
        </p>
      )}
      {waiting > 0 && <p className="mt-2 text-xs text-ink-500">{money(waiting)} is waiting to be charged. Its fees are shown once it is.</p>}
    </div>
  )
}

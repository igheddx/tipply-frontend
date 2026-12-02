import { useState } from 'react'
import { Button, DisclosureChevron } from '../ui'
import { useTheme } from '../../theme/ThemeContext'
import { TermsText, formatEffective } from './TermsText'
import { termsApi, type TermsStatus, type TermsVersion } from '../../services/termsApi'

interface TermsScreenProps {
  status: TermsStatus
  /** Called with the new status once the agreement is recorded */
  onAgreed: () => void
  onSignOut: () => void
}

/**
 * The one screen between signing in and the portal when the current terms have not been agreed to: the short version first, the full
 * text one tap away, a tick box, one button. Nothing is ticked for them.
 */
export function TermsScreen({ status, onAgreed, onSignOut }: TermsScreenProps) {
  const { resolved } = useTheme()
  const [terms, setTerms] = useState<TermsVersion>(status.current!)
  const [firstTime, setFirstTime] = useState(!status.acceptedVersion)
  const [showFull, setShowFull] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const agree = async () => {
    if (!agreed || busy) return
    setBusy(true)
    setMessage('')
    try {
      const result = await termsApi.accept(terms.version)
      if (!result.error) {
        onAgreed()
        return
      }
      // The terms may have been updated while this screen was open: show the newest ones and ask again
      const fresh = await termsApi.status()
      const latest = fresh.data as TermsStatus | undefined
      if (latest?.current && latest.current.version !== terms.version) {
        setTerms(latest.current)
        setFirstTime(!latest.acceptedVersion)
        setAgreed(false)
        setShowFull(false)
        setMessage('These terms were just updated. Please read the latest version and agree to it.')
      } else if (latest && !latest.required) {
        onAgreed()
      } else {
        setMessage('We could not save your agreement. Please try again.')
      }
    } catch {
      setMessage('We could not save your agreement. Please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`min-h-screen bg-surface px-4 py-6 sm:py-10 ${resolved === 'dark' ? 'portal-dark' : ''}`}>
      <div className="mx-auto w-full max-w-2xl">
        <img src={resolved === 'dark' ? '/images/logo/tipwave-logo-v2-light.png' : '/images/logo/tipwave-logo-v2.png'} alt="Tipwave" className="mb-6 h-9 w-auto" />

        <main className="rounded-2xl bg-white p-5 shadow-lift sm:p-8" aria-labelledby="terms-title">
          <h1 id="terms-title" className="text-2xl font-bold text-ink-900">
            {firstTime ? 'Please review and agree to our terms' : 'Our terms have been updated'}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Version {terms.version} · effective {formatEffective(terms.effectiveDate)}
          </p>

          <section className="mt-5 rounded-xl bg-brand-50 p-4" aria-label="The short version">
            <h2 className="text-sm font-bold text-ink-900">The short version</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
              {terms.summary.map((point, i) => <li key={i}>{point}</li>)}
            </ul>
          </section>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowFull(v => !v)}
              aria-expanded={showFull}
              aria-controls="terms-full"
              className="flex h-11 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800"
            >
              <DisclosureChevron open={showFull} />
              {showFull ? 'Hide the full terms' : 'Read the full terms'}
            </button>
            {showFull && (
              <div
                id="terms-full"
                role="region"
                aria-label="Full terms of service"
                tabIndex={0}
                className="mt-2 max-h-[50vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <TermsText body={terms.body} />
              </div>
            )}
          </div>

          {message && <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{message}</p>}

          <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-brand-700"
            />
            <span>I have read and agree to the Tipwave Terms of Service (version {terms.version}).</span>
          </label>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" onClick={agree} loading={busy} disabled={!agreed} className="sm:min-w-[14rem]">
              Agree and continue
            </Button>
            <button type="button" onClick={onSignOut} className="h-11 rounded-xl px-4 text-sm font-semibold text-ink-500 hover:bg-slate-50">
              Sign out instead
            </button>
          </div>
          <p className="mt-4 text-xs text-ink-500">We keep a record of the version you agree to and when. Questions? Email support@tipwave.live.</p>
        </main>
      </div>
    </div>
  )
}

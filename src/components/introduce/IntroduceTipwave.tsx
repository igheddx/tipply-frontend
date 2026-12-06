import { useCallback, useEffect, useRef, useState } from 'react'
import { Banner, Button, Card, Tabs } from '../ui'
import { PRACTICES, REMINDERS, SCRIPTS, INTRO_NOTE, DEVICE_NOTE, STRIPE_LINE, SECURE_SCOPE, scriptText } from './introduceContent'

/** Copies text. Falls back to a hidden text box where the clipboard API is missing (older browsers, some in-app browsers). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the older way
  }
  try {
    const box = document.createElement('textarea')
    box.value = text
    box.setAttribute('readonly', '')
    box.style.position = 'fixed'
    box.style.opacity = '0'
    document.body.appendChild(box)
    box.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(box)
    return ok
  } catch {
    return false
  }
}

type CopyState = { id: string; ok: boolean } | null

/** A copy button with a fixed width, so "Copy" turning into "Copied" never moves the text around it. */
function CopyButton({ id, text, label, state, onCopy }: { id: string; text: string; label: string; state: CopyState; onCopy: (id: string, text: string) => void }) {
  const mine = state?.id === id ? state : null
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={mine?.ok ? 'check' : undefined}
      className="min-w-[8.5rem]"
      aria-label={label}
      onClick={() => onCopy(id, text)}
    >
      {mine ? (mine.ok ? 'Copied' : 'Not copied') : label.startsWith('Copy script') ? 'Copy script' : 'Copy line'}
    </Button>
  )
}

interface IntroduceTipwaveProps {
  /** Whether the account has at least one Tipwave device. Unknown (undefined) shows no notice. */
  hasDevice?: boolean
}

export function IntroduceTipwave({ hasDevice }: IntroduceTipwaveProps) {
  const [section, setSection] = useState<'say' | 'practices'>('say')
  const [state, setState] = useState<CopyState>(null)
  const [announce, setAnnounce] = useState('')
  // The optional Stripe sentence is in each script unless the performer unticks it; copies and the printed guide follow the choice
  const [leaveOut, setLeaveOut] = useState<Record<string, boolean>>({})
  const withStripe = (id: string) => !leaveOut[id]
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onCopy = useCallback(async (id: string, text: string) => {
    const ok = await copyText(text)
    setState({ id, ok })
    setAnnounce(ok ? 'Copied to the clipboard' : 'Could not copy. Press and hold the text to select it, then copy.')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setState(null)
      setAnnounce('')
    }, 2500)
  }, [])

  return (
    <div>
      {/* Spoken confirmation; takes no room on the page */}
      <div role="status" aria-live="polite" className="sr-only">
        {announce}
      </div>

      {/* The screen version */}
      <div className="space-y-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            items={[
              { id: 'say', label: 'What to say' },
              { id: 'practices', label: 'Best practices' }
            ]}
            active={section}
            onChange={id => setSection(id as 'say' | 'practices')}
          />
          <Button variant="secondary" size="sm" icon="download" onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </div>

        {state && !state.ok && (
          <Banner tone="warning" title="Could not copy">
            Press and hold the words to select them, then choose Copy.
          </Banner>
        )}

        {section === 'say' ? (
          <div role="tabpanel" aria-label="What to say" className="space-y-5">
            <p className="text-sm text-ink-700">{INTRO_NOTE}</p>
            {hasDevice === false && (
              <Banner tone="info" title="These scripts mention the device">
                {DEVICE_NOTE} Without a device, leave out the parts about the light.
              </Banner>
            )}
            {SCRIPTS.map(s => (
              <Card key={s.id} title={s.title} subtitle={s.when}>
                {s.note && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-500">{s.note}</p>}
                <p className="whitespace-pre-line text-base leading-relaxed text-ink-900">
                  {s.lead}{' '}
                  {withStripe(s.id) && <span className="rounded bg-brand-50 px-1 text-ink-900">{STRIPE_LINE}</span>}
                  {withStripe(s.id) && ' '}
                  {s.rest}
                </p>
                <label className="mt-3 flex min-h-[44px] cursor-pointer items-start gap-3 py-1 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
                    checked={withStripe(s.id)}
                    onChange={e => setLeaveOut(prev => ({ ...prev, [s.id]: !e.target.checked }))}
                  />
                  <span>
                    <span className="font-semibold">Optional:</span> include “{STRIPE_LINE}”
                  </span>
                </label>
                <div className="mt-2">
                  <CopyButton id={s.id} text={scriptText(s, withStripe(s.id))} label={`Copy script: ${s.title}`} state={state} onCopy={onCopy} />
                </div>
              </Card>
            ))}

            <Card title="Between songs" subtitle="Short lines to copy or say in your own words.">
              <ul className="divide-y divide-slate-100">
                {REMINDERS.map(r => (
                  <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="text-xs font-bold uppercase tracking-wide text-ink-500">{r.when}</p>
                      <p className="mt-1 text-base leading-relaxed text-ink-900">{r.text}</p>
                      {r.id === 'secure' && <p className="mt-1 text-sm text-ink-700">{SECURE_SCOPE}</p>}
                    </div>
                    <CopyButton id={`r-${r.id}`} text={r.text} label={`Copy line: ${r.when}`} state={state} onCopy={onCopy} />
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        ) : (
          <div role="tabpanel" aria-label="Best practices">
            <Card>
              <ol className="space-y-5">
                {PRACTICES.map((p, i) => (
                  <li key={p.title} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-800">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-ink-900">{p.title}</h2>
                      <p className="mt-1 text-base leading-relaxed text-ink-700">{p.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        )}
      </div>

      {/* The printed version: both sections on plain white, black text, no portal around it */}
      <div className="hidden print:block print-guide">
        <h1>Introduce Tipwave</h1>
        <p>A few words to help your audience tip, request songs, and join the moment.</p>
        <p>{INTRO_NOTE}</p>
        <p>{DEVICE_NOTE}</p>
        <h2>What to say</h2>
        {SCRIPTS.map(s => (
          <section key={s.id}>
            <h3>{s.title}</h3>
            <p className="when">{s.note ?? s.when}</p>
            <p>{scriptText(s, withStripe(s.id))}</p>
            {withStripe(s.id) && <p className="when">The sentence “{STRIPE_LINE}” is optional.</p>}
          </section>
        ))}
        <h3>Between songs</h3>
        <ul>
          {REMINDERS.map(r => (
            <li key={r.id}>
              <strong>{r.when}:</strong> {r.text}
              {r.id === 'secure' ? ` ${SECURE_SCOPE}` : ''}
            </li>
          ))}
        </ul>
        <h2>Best practices</h2>
        <ol>
          {PRACTICES.map(p => (
            <li key={p.title}>
              <strong>{p.title}.</strong> {p.text}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

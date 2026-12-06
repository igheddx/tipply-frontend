import { useEffect, useState } from 'react'
import { Banner, Button, Card } from '../ui'
import { fetchQrPng } from '../../utils/qrImage'
import { ASK, DEVICE_CHECK, DEVICE_SIGN_LINE, DISPLAY_PRACTICES, SIGN, recipientLine, type DisplayKind } from './displayContent'
import { copyText } from './IntroduceTipwave'

interface DisplayQrCodeProps {
  kind: DisplayKind
  /** The account's name as it shows on the tipping page */
  name: string
  /** The id the account's tip link ends with; the existing QR code is fetched with it. Empty while the link is not ready. */
  tipLinkId: string
  tipLinkUrl: string | null
  hasDevice: boolean
  /** Opens the existing QR card download (4 x 6 in, US Letter, cut-out sheet) */
  onOpenCard: () => void
  /** Shown when the link is not ready yet */
  onFinishSetup?: () => void
}

/** The printed sign: wording, name and the account's own QR code, large, on plain white so it works in black and white */
function SignFace({ kind, name, qr, hasDevice, print = false }: { kind: DisplayKind; name: string; qr: string; hasDevice: boolean; print?: boolean }) {
  const w = SIGN[kind]
  const cls = print ? '' : 'text-ink-900'
  return (
    <div className={`text-center ${cls}`} data-testid={print ? 'sign-print' : 'sign-preview'}>
      <p className={print ? 'sign-headline' : 'text-2xl font-bold'}>{w.headline}</p>
      <p className={print ? 'sign-line' : 'mt-1 text-lg font-semibold'}>{w.line}</p>
      <img
        src={qr}
        alt={`Tipwave QR code for ${name}`}
        className={print ? 'sign-qr' : 'mx-auto mt-4 h-auto w-full max-w-[18rem] rounded-xl border border-slate-200 bg-white p-3'}
        style={{ imageRendering: 'pixelated' }}
      />
      <p className={print ? 'sign-name' : 'mt-3 text-base font-bold'}>{name}</p>
      {hasDevice && <p className={print ? 'sign-line' : 'mt-1 text-sm font-semibold text-brand-700'}>{DEVICE_SIGN_LINE}</p>}
      {w.thanks && <p className={print ? 'sign-thanks' : 'mt-1 text-sm text-ink-700'}>{w.thanks}</p>}
    </div>
  )
}

export function DisplayQrCode({ kind, name, tipLinkId, tipLinkUrl, hasDevice, onOpenCard, onFinishSetup }: DisplayQrCodeProps) {
  const [section, setSection] = useState<'qr' | 'tips'>('qr')
  const [qr, setQr] = useState<string | null>(null)
  const [qrFailed, setQrFailed] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!tipLinkId) return
    let cancelled = false
    let url: string | null = null
    setQr(null)
    setQrFailed(false)
    fetchQrPng(tipLinkId)
      .then(blob => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setQr(url)
      })
      .catch(() => !cancelled && setQrFailed(true))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [tipLinkId])

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && !!tipLinkUrl
  const copyLink = async () => {
    if (!tipLinkUrl) return
    setNote((await copyText(tipLinkUrl)) ? 'Link copied' : 'Could not copy the link. Press and hold it to select it.')
    window.setTimeout(() => setNote(''), 2500)
  }
  const share = async () => {
    try {
      await navigator.share({ title: `Tip ${name}`, url: tipLinkUrl ?? '' })
    } catch {
      // the person closed the share sheet: nothing to say
    }
  }

  const practices = DISPLAY_PRACTICES.filter(p => !p.deviceOnly || hasDevice)

  return (
    <div>
      <div role="status" aria-live="polite" className="sr-only">
        {note}
      </div>

      <div className="space-y-5 print:hidden">
        <div role="tablist" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {([
            ['qr', 'Your QR code'],
            ['tips', 'Placement & best practices']
          ] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={section === id}
              onClick={() => setSection(id)}
              className={`flex h-10 shrink-0 items-center rounded-lg px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                section === id ? 'bg-white text-brand-800 shadow-card' : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {section === 'qr' ? (
          <div role="tabpanel" aria-label="Your QR code" className="space-y-5">
            {!tipLinkId || !tipLinkUrl ? (
              <Banner
                tone="info"
                title="Your QR code is not ready yet"
                action={onFinishSetup ? <Button variant="secondary" size="sm" onClick={onFinishSetup}>Finish payout set-up</Button> : undefined}
              >
                We hold the code back until you can receive money, so nobody scans a page that cannot take a tip.
              </Banner>
            ) : (
              <Card title={name} subtitle={recipientLine(kind, name)}>
                {qr ? (
                  <SignFace kind={kind} name={name} qr={qr} hasDevice={hasDevice} />
                ) : qrFailed ? (
                  <p className="py-10 text-center text-sm text-red-700">The QR code could not be loaded. Refresh the page and try again.</p>
                ) : (
                  <div className="flex h-72 items-center justify-center text-sm text-ink-500">Loading your QR code…</div>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button icon="download" disabled={!qr} onClick={() => window.print()}>
                    Print sign
                  </Button>
                  <Button variant="secondary" icon="download" onClick={onOpenCard}>
                    Download card
                  </Button>
                  {canShare && (
                    <Button variant="secondary" onClick={() => void share()}>
                      Share link
                    </Button>
                  )}
                  <Button variant="ghost" onClick={() => void copyLink()}>
                    Copy link
                  </Button>
                  <Button variant="ghost" icon="qr" onClick={() => window.open(tipLinkUrl, '_blank', 'noopener')}>
                    Open tip page
                  </Button>
                </div>
                {note && <p className="mt-2 text-sm text-ink-500">{note}</p>}
                <p className="mt-3 text-xs text-ink-500">
                  Print at actual size (100%, not “fit to page”) and keep the white border around the code. This is the same code as on your Home screen, and it never changes.
                </p>
              </Card>
            )}
          </div>
        ) : (
          <div role="tabpanel" aria-label="Placement & best practices" className="space-y-5">
            <Card>
              <ol className="space-y-5">
                {practices.map((p, i) => (
                  <li key={p.title} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-800">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-ink-900">{p.title}</h2>
                      <p className="mt-1 text-base leading-relaxed text-ink-700">{p.text}{hasDevice && p.deviceText ? ` ${p.deviceText}` : ''}</p>
                      {(p.points || (p.title === 'Check before service starts' && hasDevice)) && (
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-base leading-relaxed text-ink-700">
                          {p.points?.map(x => <li key={x}>{x}</li>)}
                          {p.title === 'Check before service starts' && hasDevice && <li>{DEVICE_CHECK}</li>}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
            <Card title="If a customer asks" subtitle="An optional answer in your own words. It is not a script you need to use.">
              <p className="text-base leading-relaxed text-ink-900">{hasDevice ? ASK.device : ASK.appOnly}</p>
            </Card>
          </div>
        )}
      </div>

      {/* The printed sign: the wording, then the account's own QR code at a fixed large size with its white border */}
      {qr && (
        <div className="hidden print:block print-sign">
          <SignFace kind={kind} name={name} qr={qr} hasDevice={hasDevice} print />
        </div>
      )}
    </div>
  )
}

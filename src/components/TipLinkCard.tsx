import { Button, Card } from './ui'

interface TipLinkCardProps {
  /** The account's permanent tip page. Null while the account cannot take payments yet: nothing to share is shown then. */
  url: string | null
  /** Whether the link has a device to open now. With none, the page still takes tips. */
  hasDevice: boolean
  downloading?: boolean
  onDownload: () => void
  onCopy: () => void
  /** Shown while the link is locked: takes the owner to payout set-up */
  onFinishSetup?: () => void
  /** True when Stripe has the account but is still waiting for details: the button then says "Continue with Stripe" */
  stripePending?: boolean
  /** True while Stripe's page is being opened */
  opening?: boolean
  /** An extra line under the link (a venue explains who is tipped through it) */
  note?: string
  /** True where "Open Live" is the main action on the same page: printing is then a quieter button, so only one thing is filled */
  quietPrint?: boolean
  /** Opens the "Display your Tipwave QR code" guide (businesses and individuals): where to put the sign and how to print it */
  onShowGuide?: () => void
}

/**
 * The one tip link and QR code for the account. It does not change when the owner changes devices, so printed codes stay good.
 * Until the account can take payments the link is NOT shown (so nobody prints or shares a page that cannot take a tip).
 */
export function TipLinkCard({ url, hasDevice, downloading = false, onDownload, onCopy, onFinishSetup, stripePending = false, opening = false, note, quietPrint = false, onShowGuide }: TipLinkCardProps) {
  if (!url) {
    return (
      <Card title="Your tip link" subtitle="Your link and QR code appear here as soon as your payout set-up is finished.">
        <p className="text-sm text-ink-700" data-testid="tip-link-locked">
          {stripePending
            ? 'Stripe is still waiting for a few details from you. We hold the link back until you can receive money, so nobody scans a page that cannot take a tip yet.'
            : 'We hold the link back until you can receive money, so nobody scans a page that cannot take a tip yet.'}
        </p>
        {onFinishSetup && (
          <div className="mt-3">
            <Button variant="secondary" loading={opening} onClick={onFinishSetup}>
              {stripePending ? 'Continue with Stripe' : 'Set up payouts'}
            </Button>
          </div>
        )}
      </Card>
    )
  }
  return (
    <Card title="Your tip link" subtitle="This link and QR code stay the same, even if you change devices. Print it once.">
      <p className="break-all rounded-xl bg-surface px-3 py-2 text-sm font-semibold text-ink-900" data-testid="tip-link-url">
        {url}
      </p>
      {note && <p className="mt-2 text-xs text-ink-500">{note}</p>}
      {!hasDevice && <p className="mt-2 text-xs text-ink-500">This link takes tips without a device. Add a Tipwave device if you want lights and sound.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant={quietPrint ? 'secondary' : 'primary'} icon="download" loading={downloading} onClick={onDownload}>
          Print QR code
        </Button>
        <Button variant="secondary" icon="qr" onClick={() => window.open(url, '_blank', 'noopener')}>
          Open tip page
        </Button>
        <Button variant="ghost" onClick={onCopy}>
          Copy link
        </Button>
        {onShowGuide && (
          <Button variant="ghost" icon="bulb" onClick={onShowGuide}>
            Where to display it
          </Button>
        )}
      </div>
    </Card>
  )
}

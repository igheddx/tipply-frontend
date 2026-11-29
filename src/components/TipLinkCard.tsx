import { Button, Card } from './ui'

interface TipLinkCardProps {
  /** The account's permanent tip page, e.g. https://app.tipwave.live/tip/… */
  url: string
  /** Whether the link has a device to open now. With none, the page asks the visitor to come back soon. */
  hasDevice: boolean
  downloading?: boolean
  onDownload: () => void
  onCopy: () => void
}

/** The one tip link and QR code for the account. It does not change when the owner changes devices, so printed codes stay good. */
export function TipLinkCard({ url, hasDevice, downloading = false, onDownload, onCopy }: TipLinkCardProps) {
  return (
    <Card title="Your tip link" subtitle="This link and QR code stay the same, even if you change devices. Print it once.">
      <p className="break-all rounded-xl bg-surface px-3 py-2 text-sm font-semibold text-ink-900" data-testid="tip-link-url">
        {url}
      </p>
      {!hasDevice && <p className="mt-2 text-xs text-ink-500">This link takes tips without a device. Add a Tipwave device if you want lights and sound.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button icon="download" loading={downloading} onClick={onDownload}>
          Download QR code
        </Button>
        <Button variant="secondary" icon="qr" onClick={() => window.open(url, '_blank', 'noopener')}>
          Open tip page
        </Button>
        <Button variant="ghost" onClick={onCopy}>
          Copy link
        </Button>
      </div>
    </Card>
  )
}

import { BrandIcon } from '../icons/BrandIcons'
import { tipperPrivacyUrl, tipperTermsUrl } from '../../utils/tipperTerms'
import { photoSrc } from '../../utils/photoUrl'
import type React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { APP_VERSION } from '../../utils/appVersion'
import { tipPalette } from '../../utils/tipTheme'
import { TestSiteStrip } from './TestSiteStrip'

/** Gradient behind each of the six amounts, in order. They match the light colors the device shows. */
const AMOUNT_STYLES: { background: string; color: string }[] = [
  // The $2 tile is a deeper teal than the light on the device, so the white number reads in sunlight (3:1 or better everywhere)
  { background: 'linear-gradient(135deg,#139e92,#0b8579)', color: '#FFFFFF' },
  { background: 'linear-gradient(135deg,#22b8d6,#0e7490)', color: '#FFFFFF' },
  { background: 'linear-gradient(135deg,#5b9bf8,#2748b8)', color: '#FFFFFF' },
  { background: 'linear-gradient(135deg,#f472b6,#c92a70)', color: '#FFFFFF' },
  { background: 'linear-gradient(135deg,#fb7185,#d92d4b)', color: '#FFFFFF' },
  // dark text: white on yellow is hard to read
  { background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#3B2300' }
]

const CARD_BRANDS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'Amex',
  discover: 'Discover',
  diners: 'Diners',
  jcb: 'JCB',
  unionpay: 'UnionPay'
}

export function formatMoney(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`
}

export function cardLabel(card: { brand?: string; last4?: string } | null): string {
  if (!card?.last4) return 'Card on file'
  const brand = card.brand ? CARD_BRANDS[card.brand.toLowerCase()] ?? '' : ''
  return `${brand ? `${brand} ` : ''}••${card.last4}`
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || 'T'
}

export interface TipScreenProps {
  /** False until the tipper has saved a card. The bar then invites them to add one, and the amounts open the card sheet. */
  hasCard?: boolean
  performerName: string
  /** "team" for a food truck, café or crew: the page thanks the team instead of tipping a person */
  collectingFor?: 'self' | 'service' | 'team'
  photoUrl?: string
  bio?: string
  /** On a venue's device: the venue the performer is playing at */
  venueName?: string
  amounts: number[]
  /** False until the performer and the tipper's ID have loaded: shows placeholders and ignores taps */
  ready: boolean
  /** The amount tapped most recently, shown as "Sent" for a moment */
  sentAmount: number | null
  onTip: (amount: number) => void
  canRequestSong: boolean
  selectedSong: { title: string; artist: string } | null
  /** The song that was just sent with a tip, shown for a few seconds as "Request sent" */
  sentSong?: { title: string; artist: string } | null
  onOpenSongPicker: () => void
  onClearSong: () => void
  card: { brand?: string; last4?: string } | null
  onChangeCard: () => void
  /** What this tipper has given in the last 24 hours */
  total: number
  /** A quick question shown in the bottom bar in place of the card and total. Same height, so nothing moves. */
  bottomBarOverride?: React.ReactNode
  /** A quiet link in the footer, e.g. "Give feedback" */
  footerLink?: React.ReactNode
  /** Opens the tipper's own list of tips. When given, the "Tipped today" total is a button for it. */
  onShowTips?: () => void
  /** Space to leave above the page for a banner drawn over the top (the admin TEST strip), e.g. "1.75rem" */
  topOffset?: string
}

/**
 * The tip page. Everything fits on one screen with no scrolling: the six amounts take whatever height is left
 * after the header, the song row and the bottom bar, so they shrink on short phones instead of being cut off.
 */
export function TipScreen({
  performerName,
  venueName,
  photoUrl,
  bio,
  collectingFor,
  amounts,
  ready,
  sentAmount,
  onTip,
  canRequestSong,
  selectedSong,
  sentSong = null,
  onOpenSongPicker,
  onClearSong,
  card,
  hasCard = true,
  onChangeCard,
  total,
  bottomBarOverride,
  footerLink,
  onShowTips,
  topOffset
}: TipScreenProps) {
  // Phones paint the area behind their status bar and address bar from the page background and the theme color.
  // Match both to this screen while it is open, so there is no light strip at the top or bottom.
  // Safari on iPhone only picks up a changed theme color when the tag is replaced, so replace it rather than edit it.
  const palette = useMemo(() => tipPalette(APP_VERSION), [])
  // A photo that cannot load falls back to the initials, never a broken-image icon
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)
  // A long bio is one line with "…" and opens in a card that floats over the page: nothing below it moves
  const [bioOpen, setBioOpen] = useState(false)
  const [bioCut, setBioCut] = useState(false)
  const bioLine = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const measure = () => {
      const el = bioLine.current
      setBioCut(!!el && el.scrollWidth > el.clientWidth + 1)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [bio, performerName])
  useEffect(() => {
    if (!bioOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setBioOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [bioOpen])
  useEffect(() => {
    const root = document.documentElement
    const body = document.body
    const previousTheme = document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null
    const setThemeColor = (color: string | null) => {
      document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove())
      if (color) {
        const meta = document.createElement('meta')
        meta.name = 'theme-color'
        meta.content = color
        document.head.appendChild(meta)
      }
    }
    const before = {
      rootColor: root.style.backgroundColor,
      rootImage: root.style.backgroundImage,
      rootRepeat: root.style.backgroundRepeat,
      rootBounce: root.style.overscrollBehavior,
      bodyBg: body.style.background,
      bodyBounce: body.style.overscrollBehavior
    }
    // A solid color under the gradient covers anything the gradient does not (rubber-band pull, bars that are see-through)
    root.style.backgroundColor = palette.mid
    root.style.backgroundImage = `linear-gradient(180deg,${palette.top} 0%,${palette.mid} 55%,${palette.bottom} 100%)`
    root.style.backgroundRepeat = 'no-repeat'
    body.style.background = 'transparent'
    root.style.overscrollBehavior = 'none'
    body.style.overscrollBehavior = 'none'
    setThemeColor(palette.top)
    return () => {
      root.style.backgroundColor = before.rootColor
      root.style.backgroundImage = before.rootImage
      root.style.backgroundRepeat = before.rootRepeat
      root.style.overscrollBehavior = before.rootBounce
      body.style.background = before.bodyBg
      body.style.overscrollBehavior = before.bodyBounce
      setThemeColor(previousTheme)
    }
  }, [palette])

  return (
    <>
    {/* Reaches past every edge of the screen, so a strip the phone leaves uncovered under its toolbar is the same dark color, never white */}
    <div aria-hidden="true" className="pointer-events-none fixed" style={{ inset: '-80px 0', zIndex: -1, background: palette.mid }} />
    <div
      data-top-offset={topOffset || undefined}
      className="fixed inset-0 overflow-hidden text-white"
      style={{
        height: 'calc(var(--tw-dvh, 1dvh) * 100)',
        paddingTop: `calc(env(safe-area-inset-top) + 0.75rem${topOffset ? ` + ${topOffset}` : ''})`,
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.5rem)',
        // The top and bottom edges are plain #0a2533 and #0f3447, the same colors the phone's bars are given,
        // so the screen runs into them with no visible seam. The soft glows sit inside, away from the edges.
        background:
          `radial-gradient(60% 30% at 88% 22%, ${palette.glowA}, transparent 70%),` +
          `radial-gradient(60% 30% at 12% 78%, ${palette.glowB}, transparent 70%),` +
          `linear-gradient(180deg,${palette.top} 0%,${palette.mid} 55%,${palette.bottom} 100%)`
      }}
    >
      {/* The colour fills the screen; the tip page itself is always a phone-width column, centred, however wide the window is */}
      <div className="mx-auto flex h-full w-full max-w-[480px] flex-col gap-2.5 px-4">
      {palette.test && <TestSiteStrip className="self-end" />}
      <header className="relative flex flex-none items-center gap-3">
        {photoUrl && failedPhoto !== photoUrl ? (
          <img
            src={photoSrc(photoUrl)}
            alt=""
            onError={() => setFailedPhoto(photoUrl)}
            className="h-10 w-10 flex-none rounded-full border-2 border-white/30 object-cover"
          />
        ) : (
          <div
            aria-hidden
            className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-sm font-extrabold"
            style={{ background: performerName ? 'linear-gradient(135deg,#06b6c8,#e5548c)' : 'rgba(255,255,255,0.15)' }}
          >
            {performerName ? initials(performerName) : ''}
          </div>
        )}
        <div className="min-w-0">
          {performerName ? (
            <h1 className="truncate text-lg font-extrabold leading-tight">{collectingFor === 'team' ? `Thank the team at ${performerName}` : `Tip ${performerName}`}</h1>
          ) : (
            <div aria-hidden className="h-5 w-40 animate-pulse rounded bg-white/20" />
          )}
          {venueName && performerName && <p className="truncate text-sm font-semibold text-white/95">Performing at {venueName}</p>}
          {bio && (
            <button
              type="button"
              onClick={() => bioCut && setBioOpen(o => !o)}
              aria-expanded={bioCut ? bioOpen : undefined}
              aria-haspopup={bioCut ? 'dialog' : undefined}
              aria-label={bioCut ? 'Read the full bio' : undefined}
              tabIndex={bioCut ? 0 : -1}
              className={`flex max-w-full items-center gap-1 text-left text-sm text-white/90 [@media(max-height:640px)]:hidden ${bioCut ? '' : 'cursor-default'}`}
            >
              <span ref={bioLine} className="min-w-0 truncate">
                {bio}
              </span>
              {bioCut && (
                <span className="flex h-4 w-4 flex-none items-center justify-center" aria-hidden>
                  <BrandIcon name="chevron-down" size={16} tone="inverse" />
                </span>
              )}
            </button>
          )}
        </div>
        {bioOpen && bio && (
          <>
            <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label="Close" onClick={() => setBioOpen(false)} />
            <div
              role="dialog"
              aria-label={performerName ? `About ${performerName}` : 'About'}
              className="absolute inset-x-0 top-full z-50 mt-2 max-h-[calc(var(--tw-dvh,1dvh)*40)] overflow-y-auto whitespace-pre-line break-words rounded-2xl border border-white/25 bg-[#0f3447]/95 p-4 text-sm leading-relaxed text-white shadow-2xl backdrop-blur"
            >
              {bio}
            </div>
          </>
        )}
      </header>

      {/* The song request lives right under the performer, so it reads top to bottom: song first, then an amount */}
      {sentSong ? (
        <div
          role="status"
          className="flex flex-none items-center gap-3 rounded-[16px] border px-3.5 py-2.5"
          style={{ background: 'rgba(34,197,94,0.22)', borderColor: 'rgba(74,222,128,0.6)' }}
        >
          <BrandIcon name="check-circle" size={26} color="#86EFAC" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-sm font-extrabold">Request sent</span>
            <span className="truncate text-sm text-white/95">
              {sentSong.title} · {sentSong.artist}
            </span>
          </span>
        </div>
      ) : selectedSong ? (
        <div
          className="flex-none rounded-[16px] border px-3.5 py-2.5"
          style={{ background: 'rgba(6,182,200,0.2)', borderColor: 'rgba(6,182,200,0.6)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white/15">
              <BrandIcon name="music" size={20} tone="inverse" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-xs font-bold uppercase tracking-wider text-white/90">Your request</span>
              <span className="truncate text-[14px] font-extrabold">{selectedSong.title}</span>
              <span className="truncate text-sm text-white/90">{selectedSong.artist}</span>
            </span>
            <button type="button" onClick={onOpenSongPicker} className="flex-none px-1 text-sm font-semibold text-white underline">
              Change
            </button>
            <button type="button" onClick={onClearSong} aria-label="Remove song request" className="flex h-8 w-8 flex-none items-center justify-center rounded-full active:bg-white/10">
              <BrandIcon name="close" size={16} tone="inverse" />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5 border-t border-white/15 pt-2 text-sm font-bold">
            <span className="motion-safe:animate-bounce"><BrandIcon name="chevron-down" size={18} tone="inverse" strokeWidth={2.4} /></span>
            Tap an amount to send your request
          </div>
        </div>
      ) : (
        canRequestSong && (
          <button
            type="button"
            onClick={onOpenSongPicker}
            className="flex flex-none items-center justify-center gap-2 rounded-[14px] border border-white/20 bg-white/10 text-[15px] font-bold active:bg-white/20"
            style={{ height: 'max(2.5rem, calc(var(--tw-dvh, 1dvh) * 5.4))' }}
          >
            <BrandIcon name="music" size={20} tone="brand" />
            Request a song
          </button>
        )
      )}

      <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-3 gap-x-2.5 gap-y-[calc(var(--tw-dvh,1dvh)*1.6)]">
        {amounts.map((amount, index) => {
          const style = AMOUNT_STYLES[index % AMOUNT_STYLES.length]
          const sent = sentAmount === amount
          return (
            <button
              key={`${amount}-${index}`}
              type="button"
              disabled={!ready}
              onClick={() => onTip(amount)}
              aria-label={`Tip ${formatMoney(amount)}`}
              className={`relative flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-[18px] border border-white/25 font-black shadow-[0_8px_20px_rgba(0,0,0,0.25)] transition-transform duration-150 active:scale-95 ${
                ready ? '' : 'animate-pulse'
              } ${selectedSong && ready ? 'tile-hint' : ''}`}
              style={{
                ...(ready ? style : { background: 'rgba(255,255,255,0.12)', color: 'transparent' }),
                fontSize: 'clamp(1.6rem, calc(var(--tw-dvh, 1dvh) * 7), 2.75rem)'
              }}
            >
              {sent ? (
                <span className="flex flex-col items-center gap-0.5" style={{ fontSize: '1rem' }}>
                  <BrandIcon name="check" size={34} tone="inverse" strokeWidth={2.6} color={style.color} />
                  <span className="text-sm font-bold uppercase tracking-wider">{sentSong ? 'Request sent' : 'Sent'}</span>
                </span>
              ) : (
                <>
                  {formatMoney(amount)}
                  {selectedSong && ready && (
                    <span className="mt-0.5 text-xs font-bold uppercase tracking-wider" style={{ fontSize: 'clamp(0.75rem, calc(var(--tw-dvh, 1dvh) * 1.8), 0.875rem)' }}>
                      Send request
                    </span>
                  )}
                </>
              )}
            </button>
          )
        })}
      </div>

      <div
        className="flex flex-none items-center justify-between gap-3 rounded-[14px] border border-white/10 px-3.5"
        style={{
          height: 'max(2.5rem, calc(var(--tw-dvh, 1dvh) * 5.2))',
          // While a question is showing, the bar takes a soft brand-teal tint so it is noticed, then returns to normal
          background: bottomBarOverride ? 'rgba(6,182,200,0.34)' : 'rgba(8,12,40,0.55)',
          borderColor: bottomBarOverride ? 'rgba(141,216,227,0.55)' : undefined
        }}
      >
        {bottomBarOverride ?? (
          <>
          <button type="button" onClick={onChangeCard} className="flex min-w-0 items-center gap-2 whitespace-nowrap text-sm text-indigo-100">
            <BrandIcon name="card" size={18} tone="brand" className="shrink-0" />
            <span>
              {hasCard ? (
                <>
                  {cardLabel(card)} · <u>Change</u>
                </>
              ) : (
                <>
                  No card yet · <u>Add one</u>
                </>
              )}
            </span>
          </button>
          {/* Nothing is shown until there is something to show: a $0 total only reads as a reminder to tip */}
          <span className="flex shrink-0 items-baseline gap-2 whitespace-nowrap" aria-live="polite">
            {total === 0 && onShowTips && (
              <button type="button" onClick={onShowTips} className="flex min-h-[32px] items-center gap-1 text-xs uppercase tracking-wider text-white/90 underline-offset-2 hover:underline">
                Your tips
                <BrandIcon name="chevron-right" size={14} tone="inverse" />
              </button>
            )}
            {total > 0 && (
              onShowTips ? (
                <button type="button" onClick={onShowTips} aria-label={`Tipped today ${formatMoney(total)}. See your tips`} className="flex items-baseline gap-2 underline-offset-2 hover:underline">
                  <span className="text-xs uppercase tracking-wider text-white/90 max-[389px]:hidden">Tipped today</span>
                  <span aria-hidden="true" className="text-xs uppercase tracking-wider text-white/90 min-[390px]:hidden">Today</span>
                  <b className="text-[19px] font-black">{formatMoney(total)}</b>
                  <BrandIcon name="chevron-right" size={14} tone="inverse" />
                </button>
              ) : (
                <>
                  <span className="text-xs uppercase tracking-wider text-white/90 max-[389px]:hidden">Tipped today</span>
                  <span aria-hidden="true" className="text-xs uppercase tracking-wider text-white/90 min-[390px]:hidden">Today</span>
                  <b className="text-[19px] font-black">{formatMoney(total)}</b>
                </>
              )
            )}
          </span>
          </>
        )}
      </div>

      <footer className="relative flex h-6 flex-none items-center justify-center">
        <span className="absolute left-0 top-1/2 flex -translate-y-1/2 items-center text-xs text-white/90">
          <a href={tipperTermsUrl()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center pr-2 underline underline-offset-2">
            Terms
          </a>
          <span aria-hidden>·</span>
          <a href={tipperPrivacyUrl()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center pl-2 underline underline-offset-2">
            Privacy
          </a>
        </span>
        <img src="/images/logo/tipwave-logo-v2-light.png" alt="Tipwave" className="h-[22px] opacity-90" />
        {footerLink && <span className="absolute right-0 top-1/2 -translate-y-1/2">{footerLink}</span>}
      </footer>
      </div>
    </div>
    </>
  )
}

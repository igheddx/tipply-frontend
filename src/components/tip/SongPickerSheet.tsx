import { useEffect, useRef, useState } from 'react'
import { useSheetPresence } from '../../hooks/useSheetPresence'
import { getApiBaseUrl } from '../../utils/config'
import logger from '../../utils/logger'
import { BrandIcon } from '../icons/BrandIcons'
import { FavoriteStar } from '../icons/FavoriteStar'
import { Button } from '../ui'
import { TipwavePulse } from '../ui/TipwavePulse'

interface Song {
  id: string
  songTitle: string
  artist: string
  // The performer marked this as one of the songs they do best
  isFavorite?: boolean
  // The performer marked this as a dance and party song
  isParty?: boolean
  // A song the guest typed (not on the list): it has no id of its own
  custom?: boolean
  // Minutes since the performer played this song, while that was within the last 90 minutes
  playedMinutesAgo?: number | null
}

export const playedLabel = (mins: number) =>
  mins < 1 ? 'Played just now' : mins < 60 ? `Played ${mins} min ago` : `Played ${Math.floor(mins / 60)}h ${mins % 60}m ago`

export interface PickedSong {
  id: string
  title: string
  artist: string
  requestorName?: string
  note?: string
  /** The guest typed it; the tip carries the words, not a song id */
  custom?: boolean
}

interface SongPickerSheetProps {
  open: boolean
  deviceUuid: string
  /** Guests may type a song that is not on the list (the performer's choice) */
  allowCustom?: boolean
  /** Pre-filled when the tipper reopens the sheet to change their request */
  current?: PickedSong | null
  onClose: () => void
  onPick: (song: PickedSong) => void
  /**
   * Set when the sheet opened because a tip amount was tapped and the performer likes to ask about a song first. The sheet then offers
   * "No thanks, just tip $X" and its confirm button sends the tip with the song. Closing the sheet sends nothing.
   */
  askAmount?: number | null
  onSkip?: () => void
}

/** The small "Party" mark on a dance and party song: the same teal as the rest, with the Tipwave party icon */
function PartyMark() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700" data-party-mark="true">
      <BrandIcon name="party" size={12} />
      Party
    </span>
  )
}

/**
 * One song in the list. Artist favorites stand out by position (their own section on top) and a quiet teal accent, in the
 * same brand color as everything else. When they are grouped under their heading the row does not repeat the label.
 */
function SongRow({ song, onChoose, showMarker, showParty }: { song: Song; onChoose: (song: Song) => void; showMarker: boolean; showParty: boolean }) {
  const played = song.playedMinutesAgo != null && (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">{playedLabel(song.playedMinutesAgo)}</span>
  )
  if (song.isFavorite) {
    // Favorites stand out by where they sit (their own section on top), the star, and a light tint: no stripe, outline or arrow on every row
    return (
      <li>
        <button
          type="button"
          onClick={() => onChoose(song)}
          data-favorite="true"
          className="flex w-full items-center gap-3 border-b border-brand-100 bg-brand-50/70 px-3 py-3 text-left active:bg-brand-100/70"
        >
          <FavoriteStar filled size={18} className="flex-none text-brand-600" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-ink-900">{song.songTitle}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-700">
              <span>{song.artist}</span>
              {showMarker && <span className="font-semibold text-brand-700">Artist favorite</span>}
              {showParty && song.isParty && <PartyMark />}
              {played}
            </span>
          </span>
        </button>
      </li>
    )
  }
  return (
    <li>
      <button type="button" onClick={() => onChoose(song)} className="w-full border-b border-slate-100 py-3 text-left active:bg-slate-50">
        <div className="text-[15px] font-semibold">{song.songTitle}</div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-700">
          <span>{song.artist}</span>
          {showParty && song.isParty && <PartyMark />}
          {played}
        </div>
      </button>
    </li>
  )
}

/**
 * Bottom sheet for choosing a song. The tip page behind it never scrolls; the list inside the sheet is the
 * only scrolling region. The catalog shows straight away (A to Z), and typing narrows it down.
 */
// How many songs the first request asks for (shown immediately), and the most the whole-list request asks for
const FIRST_PAGE = 100
const WHOLE_LIST = 5000 // the same as the most the server returns in one request

// The sheet's motion, in CSS. It used to be a spring (damping 32, stiffness 320) from the animation library. That spring settles in 328 ms and
// overshoots by 0.2% (invisible), and this cubic-bezier follows it to within 1% of the travel at every moment. The backdrop fades over 300 ms
// with the library's default fade curve.
const SHEET_MS = 330
const SHEET_EASE = 'cubic-bezier(0.25, 0.16, 0.2, 1)'
const FADE_MS = 300
const FADE_EASE = 'cubic-bezier(0.25, 0.1, 0.35, 1)'

export function SongPickerSheet({ open, deviceUuid, allowCustom = false, current, onClose, onPick, askAmount = null, onSkip }: SongPickerSheetProps) {
  const [query, setQuery] = useState('')
  const [songs, setSongs] = useState<Song[]>([])
  // How many songs the performer marked Party: the filter below the search shows only when there is at least one
  const [partyCount, setPartyCount] = useState(0)
  const [partyOnly, setPartyOnly] = useState(false)
  const [loading, setLoading] = useState(false)
  const [chosen, setChosen] = useState<Song | null>(null)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const requestId = useRef(0)
  const asking = askAmount != null && !!onSkip
  const { mounted, shown } = useSheetPresence(open, SHEET_MS)
  // Read at the moment the sheet opens, so a new `current` object on every parent render cannot reset the fields
  const currentRef = useRef(current)
  currentRef.current = current

  // Start fresh each time the sheet opens
  useEffect(() => {
    if (!open) return
    setQuery('')
    setPartyOnly(false)
    setChosen(null)
    setName(currentRef.current?.requestorName ?? '')
    setNote(currentRef.current?.note ?? '')
  }, [open])

  // Load the catalog, narrowed by what has been typed
  useEffect(() => {
    if (!open || !deviceUuid) return
    const id = ++requestId.current
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const search = query.trim()
        const base = `${getApiBaseUrl()}/api/songcatalog/performer/${deviceUuid}`
        const suffix = `${search ? `&search=${encodeURIComponent(search)}` : ''}${partyOnly ? '&partyOnly=true' : ''}`
        // The first page appears at once. A catalog is often bigger than one page (the list used to stop after the first 100,
        // partway through the B songs), so when the page came back full the whole list is fetched right behind it.
        const response = await fetch(`${base}?limit=${FIRST_PAGE}${suffix}`)
        if (response.ok && id === requestId.current) {
          const first = await response.json()
          setSongs(first)
          const party = Number(response.headers?.get?.('X-Party-Count') ?? 0)
          if (Number.isFinite(party)) setPartyCount(party)
          if (Array.isArray(first) && first.length >= FIRST_PAGE) {
            const all = await fetch(`${base}?limit=${WHOLE_LIST}${suffix}`)
            if (all.ok && id === requestId.current) setSongs(await all.json())
          }
        }
      } catch (error) {
        logger.error('Error loading songs:', error)
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    }, query ? 300 : 0)
    return () => clearTimeout(timer)
  }, [open, deviceUuid, query, partyOnly])

  // With no search, artist favorites get their own section on top; a search shows one list, favorites marked
  const favorites = songs.filter((song) => song.isFavorite)
  const others = songs.filter((song) => !song.isFavorite)
  const showSections = !query.trim() && !partyOnly && favorites.length > 0
  // What the guest typed, shown as its own row (two letters or more) when the performer lets guests type
  const typedSong = query.trim().length >= 2 ? query.trim().replace(/\s+/g, ' ').slice(0, 80) : ''

  const confirm = () => {
    if (!chosen) return
    onPick({
      id: chosen.id,
      title: chosen.songTitle,
      artist: chosen.artist,
      ...(chosen.custom ? { custom: true } : {}),
      requestorName: name.trim() || undefined,
      note: note.trim() || undefined
    })
  }

  if (!mounted) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60"
      style={{ opacity: shown ? 1 : 0, transition: `opacity ${FADE_MS}ms ${FADE_EASE}` }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Pick a song"
        className="flex w-full max-w-[480px] flex-col rounded-t-[22px] bg-white text-ink-900 shadow-2xl"
        style={{
          maxHeight: '85dvh',
          height: chosen ? 'auto' : '85dvh',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)',
          transform: shown ? 'translateY(0)' : 'translateY(100%)',
          transition: `transform ${SHEET_MS}ms ${SHEET_EASE}`,
          willChange: 'transform'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 flex-none rounded-full bg-slate-300" />

        {chosen ? (
          <div className="flex flex-col gap-3 px-4 pb-1 pt-3">
            <div className="flex items-center gap-3 rounded-2xl bg-brand-50 p-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white">
                <BrandIcon name="music" size={22} />
              </span>
              <div className="min-w-0">
                <div className="truncate font-bold">{chosen.songTitle}</div>
                {chosen.artist && <div className="truncate text-sm text-ink-700">{chosen.artist}</div>}
                {chosen.custom && <div className="truncate text-sm text-ink-700">Your own request</div>}
              </div>
            </div>
            {chosen.isFavorite && (
              <div className="flex items-start gap-2.5 rounded-xl border border-brand-100 border-l-4 border-l-brand-500 bg-brand-50/70 px-3 py-2.5 text-sm text-ink-900">
                <FavoriteStar filled size={18} className="mt-0.5 flex-none text-brand-600" />
                <span>
                  <strong>Artist favorite.</strong> One of the songs they do best. Great pick!
                </span>
              </div>
            )}
            {chosen.playedMinutesAgo != null && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                <BrandIcon name="info" size={18} />
                <span>
                  <strong>{playedLabel(chosen.playedMinutesAgo)}.</strong> You can still request it, or pick a different song.
                </span>
              </div>
            )}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              placeholder="Your name (optional)"
              className="rounded-xl border border-slate-300 px-3 py-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder="Add a note (optional)"
              className="resize-none rounded-xl border border-slate-300 px-3 py-3 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-ink-700">
              <BrandIcon name="info" size={18} />
              <span>
                {asking ? (
                  <>
                    <strong className="text-ink-900">Your ${askAmount} tip goes with this song.</strong> Tap send when you are ready.
                  </>
                ) : (
                  <>
                    <strong className="text-ink-900">Next, choose a tip amount.</strong> Your song request is sent together with your tip.
                  </>
                )}
              </span>
            </div>
            <Button size="lg" block onClick={confirm}>
              {asking ? `Send $${askAmount} tip with this song` : 'Choose a tip amount'}
              {!asking && <BrandIcon name="chevron-right" size={18} tone="inverse" strokeWidth={2.2} />}
            </Button>
            <Button variant="ghost" block onClick={() => setChosen(null)}>
              Choose a different song
            </Button>
            {asking && (
              <Button variant="ghost" block onClick={onSkip}>
                No thanks, just tip ${askAmount}
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-none items-center justify-between px-4 pb-2 pt-3">
              <h2 className="text-lg font-extrabold">{asking ? `Request a song with your $${askAmount} tip?` : 'Pick a song'}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full active:bg-slate-100">
                <BrandIcon name="close" size={18} color="#64748B" />
              </button>
            </div>
            {asking && (
              <div className="flex-none px-4 pb-2">
                <Button variant="secondary" block onClick={onSkip}>
                  No thanks, just tip ${askAmount}
                </Button>
              </div>
            )}
            <div className="mx-4 mb-1 flex flex-none items-center gap-2 rounded-xl border-[1.5px] border-brand-600 px-3 py-2.5">
              <BrandIcon name="search" size={18} tone="muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={allowCustom && songs.length === 0 && !query ? 'Type a song and artist' : allowCustom ? 'Search or type a song' : 'Search songs or artists'}
                aria-label={allowCustom ? 'Search or type a song' : 'Search songs or artists'}
                className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-500"
              />
            </div>
            {(partyCount > 0 || partyOnly) && (
              <div className="mx-4 mb-1 mt-1 flex flex-none gap-2" role="group" aria-label="Which songs to show">
                {[
                  { party: false, label: 'All songs' },
                  { party: true, label: 'Dance and Party songs' }
                ].map(option => (
                  <button
                    key={String(option.party)}
                    type="button"
                    aria-pressed={partyOnly === option.party}
                    onClick={() => setPartyOnly(option.party)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                      partyOnly === option.party ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-ink-700 active:bg-slate-50'
                    }`}
                  >
                    {option.party && <BrandIcon name="party" size={16} tone={partyOnly ? 'inverse' : 'brand'} />}
                    {option.label}
                  </button>
                ))}
              </div>
            )}
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
              {allowCustom && typedSong && (
                <li className="py-1.5">
                  <button
                    type="button"
                    onClick={() => setChosen({ id: '', songTitle: typedSong, artist: '', custom: true })}
                    data-custom="true"
                    className="flex w-full items-center gap-3 rounded-xl border border-dashed border-brand-600 px-3 py-3 text-left active:bg-slate-50"
                  >
                    <BrandIcon name="plus" size={18} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold">Request “{typedSong}”</span>
                      <span className="block text-sm text-ink-700">Not on the list? Send it as your own request.</span>
                    </span>
                  </button>
                </li>
              )}
              {showSections && (
                <li className="px-1 pb-1 pt-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-700">
                    <FavoriteStar filled size={14} className="text-brand-600" />
                    Artist favorites
                  </div>
                  <p className="text-sm text-ink-700">Songs they do best</p>
                </li>
              )}
              {(showSections ? favorites : songs).map((song) => (
                <SongRow key={song.id} song={song} onChoose={setChosen} showMarker={!showSections} showParty={!partyOnly} />
              ))}
              {showSections && others.length > 0 && (
                <li className="px-1 pb-1 pt-4">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-ink-700">All songs</div>
                </li>
              )}
              {showSections && others.map((song) => <SongRow key={song.id} song={song} onChoose={setChosen} showMarker={!showSections} showParty />)}
              {loading && songs.length === 0 && (
                <li className="flex justify-center py-10">
                  <TipwavePulse label="Loading songs…" />
                </li>
              )}
              {!loading && songs.length === 0 && (
                <li className="px-2 py-10 text-center text-sm text-ink-700">
                  {query.trim()
                    ? allowCustom ? 'No songs on the list match.' : `No ${partyOnly ? 'dance and party ' : ''}songs match “${query.trim()}”.`
                    : allowCustom ? 'Type the song you would like to hear.' : 'This performer has not added any songs yet. You can still send a tip.'}
                  {query.trim() && (
                    <button type="button" onClick={() => setQuery('')} className="mt-2 block w-full font-semibold text-brand-700">
                      Show all songs
                    </button>
                  )}
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

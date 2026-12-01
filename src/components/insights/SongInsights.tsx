import { useState } from 'react'
import { Button, Card, EmptyState, SectionLoader, StatCard } from '../ui'
import { FavoriteStar } from '../icons/FavoriteStar'
import type { SongInsightsData } from '../../services/songInsightsApi'
import { shareText } from '../../utils/songInsights'
import { RequestTrendChart } from './RequestTrendChart'

/** Tied songs shown before "Show all" */
const TIES_SHOWN = 3

function MostRequested({ data }: { data: SongInsightsData }) {
  const [all, setAll] = useState(false)
  const tied = data.mostRequested.length
  const shown = all ? data.mostRequested : data.mostRequested.slice(0, TIES_SHOWN)
  const times = `${data.mostRequestedCount} ${data.mostRequestedCount === 1 ? 'request' : 'requests'}`
  return (
    <Card title="Most requested" subtitle={tied > 1 ? `${tied} songs tied, ${times} each` : undefined}>
      <ul className="space-y-3" data-testid="most-requested">
        {shown.map(song => (
          <li key={`${song.songTitle}|${song.artist}`} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="break-words text-lg font-bold text-ink-900">{song.songTitle}</div>
              <div className="break-words text-sm text-ink-500">{song.artist}</div>
            </div>
            {tied === 1 && <div className="shrink-0 pt-1 text-sm font-bold text-brand-800">{times}</div>}
          </li>
        ))}
      </ul>
      {tied > TIES_SHOWN && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setAll(v => !v)}>
          {all ? 'Show fewer' : `Show all ${tied}`}
        </Button>
      )}
    </Card>
  )
}

function Favorites({ data, own }: { data: SongInsightsData; own: boolean }) {
  const share = shareText(data.favoriteRequests, data.totalRequests)
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <FavoriteStar size={18} className="text-amber-500" />
          {own ? 'Your favorites' : 'Artist favorites'}
        </span>
      }
    >
      {!data.hasFavorites ? (
        <p className="text-sm text-ink-700">
          {own ? 'Star songs in My songs to see how often they are requested.' : 'This performer has not starred any songs.'}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
            <div className="text-4xl font-bold text-ink-900" data-testid="favorite-share">{share}</div>
            <div className="pb-1 text-sm text-ink-500">
              {data.favoriteRequests} of {data.totalRequests} {data.totalRequests === 1 ? 'request' : 'requests'}
            </div>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${(data.favoriteRequests / Math.max(1, data.totalRequests)) * 100}%` }} />
          </div>
        </>
      )}
    </Card>
  )
}

interface Props {
  /** undefined while loading, null when it could not be read */
  data: SongInsightsData | null | undefined
  onRetry: () => void
  /** The performer looking at their own figures (false for an admin) */
  own?: boolean
}

/** A performer's song request figures. The performer and the admin see the same screen, so the numbers always match. */
export function SongInsights({ data, onRetry, own = true }: Props) {
  if (data === undefined) return <SectionLoader label="Loading song insights…" className="h-40 rounded-2xl bg-slate-100" />
  if (data === null) {
    return (
      <Card>
        <EmptyState icon="error" title="Song insights could not be loaded" action={<Button variant="secondary" onClick={onRetry}>Try again</Button>} />
      </Card>
    )
  }
  if (data.totalRequests === 0) {
    return (
      <Card>
        <EmptyState icon="music" title="No song requests yet">
          {own ? 'Your figures appear here after the first request.' : 'Figures appear here after the first request.'}
        </EmptyState>
      </Card>
    )
  }
  return (
    <div className="max-w-3xl space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <StatCard variant="inline" icon="music" label="Unique songs" value={<span data-testid="unique-songs">{data.uniqueSongs.toLocaleString()}</span>} caption="All time" />
        <StatCard variant="inline" icon="mic" label="Requests" value={<span data-testid="total-requests">{data.totalRequests.toLocaleString()}</span>} caption="All time" />
      </div>
      <MostRequested data={data} />
      <Favorites data={data} own={own} />
      <RequestTrendChart shows={data.recentShows} />
    </div>
  )
}

import { useEffect, useState, type ReactNode } from 'react'
import { SectionLoader, Tabs } from '../ui'
import { SongInsights } from './SongInsights'
import { useSongInsights } from './useSongInsights'

/**
 * The Songs page. A performer who takes song requests, or has had any, gets Insights beside their song list;
 * everyone else sees the song list alone. It opens on Insights once there is something to show.
 */
export function SongsSection({ refreshKey, children }: { refreshKey?: string | number; children: ReactNode }) {
  const { data, retry } = useSongInsights(undefined, refreshKey)
  const [picked, setPicked] = useState<'insights' | 'songs' | null>(null)
  const opening = data && data.totalRequests > 0 ? 'insights' : 'songs'

  // Decided once: a request arriving later never pulls the performer away from the song list they are editing
  useEffect(() => {
    if (data !== undefined) setPicked(current => current ?? opening)
  }, [data, opening])

  if (data === undefined) return <SectionLoader label="Loading your songs…" className="h-40 rounded-2xl bg-slate-100" />
  if (data && !data.songRequestsOn && data.totalRequests === 0) return <>{children}</>

  const view = picked ?? opening
  return (
    <div className="space-y-4">
      <Tabs
        active={view}
        onChange={id => setPicked(id as 'insights' | 'songs')}
        items={[
          { id: 'insights', label: 'Insights' },
          { id: 'songs', label: 'My songs' }
        ]}
      />
      {view === 'insights' ? <SongInsights data={data} onRetry={retry} /> : children}
    </div>
  )
}

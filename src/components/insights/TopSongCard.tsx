import { Button, Card } from '../ui'
import { useSongInsights } from './useSongInsights'

/** The one-line summary on Home. It appears only once there has been a request. */
export function TopSongCard({ refreshKey, onSeeInsights }: { refreshKey?: string | number; onSeeInsights: () => void }) {
  const { data } = useSongInsights(undefined, refreshKey)
  const top = data?.mostRequested[0]
  if (!data || !top) return null
  const tied = data.mostRequested.length
  const times = `${data.mostRequestedCount} ${data.mostRequestedCount === 1 ? 'request' : 'requests'}`
  return (
    <Card title="Most requested song">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <div className="break-words text-lg font-bold text-ink-900">{top.songTitle}</div>
          <div className="break-words text-sm text-ink-500">
            {tied > 1 ? `Tied with ${tied - 1} ${tied === 2 ? 'other' : 'others'} · ${times} each` : `${top.artist} · ${times}`}
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={onSeeInsights}>
          Song insights
        </Button>
      </div>
    </Card>
  )
}

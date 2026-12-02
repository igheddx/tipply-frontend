import { SongInsights } from './SongInsights'
import { useSongInsights } from './useSongInsights'

export function AdminSongInsights({ profileId }: { profileId: string }) {
  const { data, retry } = useSongInsights(profileId)
  return <SongInsights data={data} onRetry={retry} own={false} />
}

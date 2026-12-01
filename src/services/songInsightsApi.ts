import { apiService } from './api'

export interface RequestedSong {
  songTitle: string
  artist: string
}

export interface ShowRequestCount {
  showId: string
  /** The performer's own name for the show; null means "use the default name" */
  name: string | null
  startedAt: string
  requests: number
}

/** All-time song request figures. Counts only: no money and nobody named. */
export interface SongInsightsData {
  songRequestsOn: boolean
  totalRequests: number
  uniqueSongs: number
  /** The most requested song, or every song tied for it */
  mostRequested: RequestedSong[]
  mostRequestedCount: number
  hasFavorites: boolean
  /** Requests for songs that are starred now */
  favoriteRequests: number
  /** The last finished shows, oldest first */
  recentShows: ShowRequestCount[]
}

export const songInsightsApi = {
  mine: () => apiService.get('/api/song-insights'),
  admin: (profileId: string) => apiService.get(`/api/admin/performers/${profileId}/song-insights`)
}

import { apiService } from './api'

export interface ShowSummary {
  id: string
  /** The performer's own name for it; null means "use the default name" */
  name: string | null
  venueName: string | null
  startedAt: string
  /** When it ended, or its latest tip while it is still going */
  endedAt: string
  isLive: boolean
  tipCount: number
  /** Tips received (charged plus waiting), before fees. Refunded and failed tips are not counted. */
  gross: number
  waitingGross: number
  fees: number
  youKeep: number
  /** Taken out of the charged tips: the card processing fee (Stripe) and Tipwave's platform fee, shown separately */
  processingFees?: number
  platformFees?: number
  /** False while some charged tip's card processing fee is still provisional (Stripe finalizes it a little after the charge) */
  feesFinal?: boolean
  refundedCount: number
  refundedGross: number
  /** Different people who tipped in this show, and how many of them had tipped this performer before */
  tipperCount?: number
  returningTipperCount?: number
  /** Business accounts: how many people worked, and each person's equal share of what the team kept (null until entered) */
  workerCount?: number | null
  sharePerPerson?: number | null
}

export interface ShowList {
  shows: ShowSummary[]
  total: number
  page: number
  pageSize: number
}

export interface ShowTip {
  id: string
  createdAt: string
  amount: number
  /** processed, pending or refunded */
  status: string
  /** It came with a song request, or it was a tip only */
  hasSongRequest?: boolean
  /** Fees taken out of this tip once charged (null before) */
  processingFee?: number | null
  platformFee?: number | null
  youKeep?: number | null
  feeFinal?: boolean
  /** pending or declined when a refund was asked for this tip */
  refundRequest?: 'pending' | 'declined' | null
}

export interface BestShow {
  id: string
  name: string | null
  venueName: string | null
  startedAt: string
  endedAt: string
  /** Tips received (charged plus waiting), before fees */
  gross: number
  tipCount: number
}

export interface BestShowResponse {
  best: BestShow | null
  /** The best total of every other finished show */
  previousBest: number | null
  /** True once, after a show that beat every earlier one */
  celebrate: boolean
}

export const showApi = {
  /** Whether the shows feature is switched on for this site */
  async enabled(): Promise<boolean> {
    const res = await apiService.get('/api/features')
    return !!res.data?.shows
  },
  current: () => apiService.get('/api/shows/current'),
  best: () => apiService.get('/api/shows/best'),
  bestCelebrated: (showId: string) => apiService.post('/api/shows/best/celebrated', { showId }),
  list: (page = 1, pageSize = 20) => apiService.get(`/api/shows?page=${page}&pageSize=${pageSize}`),
  startNew: () => apiService.post('/api/shows/new'),
  end: (id: string) => apiService.post(`/api/shows/${id}/end`),
  setWorkers: (id: string, count: number) => apiService.put(`/api/shows/${id}/workers`, { count }),
  update: (id: string, body: { name: string | null; venueName: string | null }) => apiService.put(`/api/shows/${id}`, body),
  mergeIntoPrevious: (id: string) => apiService.post(`/api/shows/${id}/merge`),
  venues: () => apiService.get('/api/shows/venues'),
  /** Removes a place from the list of places. No show is changed: past shows keep the name they were given */
  hideVenue: (name: string) => apiService.post('/api/shows/venues/hide', { name }),
  tips: (id: string) => apiService.get(`/api/shows/${id}/tips`),
  split: (id: string, tipId: string) => apiService.post(`/api/shows/${id}/split`, { tipId }),
  // Admin: one performer's shows and the song requests inside each
  adminShows: (profileId: string, page = 1, pageSize = 10) => apiService.get(`/api/admin/performers/${profileId}/shows?page=${page}&pageSize=${pageSize}`),
  adminShowRequests: (profileId: string, showId: string, page = 1, pageSize = 10) =>
    apiService.get(`/api/admin/performers/${profileId}/shows/${showId}/song-requests?page=${page}&pageSize=${pageSize}`),
  adminSetShows: (enabled: boolean) => apiService.put('/api/admin/features/shows', { enabled })
}

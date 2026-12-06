import { getApiBaseUrl } from '../utils/config'

export interface TipperHistoryItem {
  id: string
  amount: number
  createdAt: string
  /** "sent", "refunded" or "not_charged" */
  status: 'sent' | 'refunded' | 'not_charged'
  performerName?: string | null
  songTitle?: string | null
  artist?: string | null
}

export interface TipperHistory {
  items: TipperHistoryItem[]
  total: number
  page: number
  pageSize: number
}

export const tipperHistoryApi = {
  /** A tipper has no account: the anonymous id their browser holds finds their own tips. Throws when the list cannot be loaded, so the sheet can say so. */
  async forTipper(userId: string, page = 1): Promise<TipperHistory> {
    const res = await fetch(`${getApiBaseUrl()}/api/tips/tipper-history/${encodeURIComponent(userId)}?page=${page}&pageSize=20`, { cache: 'no-store' })
    if (!res.ok) throw new Error(`Could not load (${res.status})`)
    return res.json()
  }
}

import { useCallback, useEffect, useState } from 'react'
import { songInsightsApi, type SongInsightsData } from '../../services/songInsightsApi'

/** Reads the signed-in performer's figures, or one performer's for an admin. */
export function useSongInsights(profileId?: string, refreshKey?: string | number) {
  const [data, setData] = useState<SongInsightsData | null | undefined>(undefined)
  const [attempt, setAttempt] = useState(0)

  // A different performer starts from empty, never showing the one before
  useEffect(() => setData(undefined), [profileId])

  useEffect(() => {
    let cancelled = false
    void (profileId ? songInsightsApi.admin(profileId) : songInsightsApi.mine()).then(res => {
      if (cancelled) return
      const body = res.data as SongInsightsData | undefined
      // A failed refresh keeps the figures already on screen
      setData(previous => (!res.error && body && Array.isArray(body.recentShows) ? body : previous ?? null))
    })
    return () => {
      cancelled = true
    }
  }, [profileId, refreshKey, attempt])

  const retry = useCallback(() => {
    setData(undefined)
    setAttempt(n => n + 1)
  }, [])

  return { data, retry }
}

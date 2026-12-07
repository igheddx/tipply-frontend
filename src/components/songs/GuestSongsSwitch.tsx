import { useEffect, useState } from 'react'
import { Card, Switch } from '../ui'
import { apiService } from '../../services/api'

/**
 * The performer's choice: may guests type a song that is not on the list? It still lights the device and carries the tip,
 * and shows on Live marked "Guest typed". On from the start while the list is empty; off for a performer who already has a list.
 */
export function GuestSongsSwitch() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    void apiService.get('/api/guest-songs/setting').then(res => {
      if (cancelled) return
      if (res.data && !res.error) setEnabled(!!(res.data as { enabled: boolean }).enabled)
      else setFailed(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async () => {
    if (enabled === null) return
    const next = !enabled
    setSaving(true)
    setFailed(false)
    const res = await apiService.put('/api/guest-songs/setting', { enabled: next })
    if (res.error) setFailed(true)
    else setEnabled(next)
    setSaving(false)
  }

  if (enabled === null && !failed) return null
  return (
    <Card className="mb-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-ink-900">Let guests type their own song</h2>
          <p className="mt-0.5 text-sm text-ink-500">
            Guests can request a song that is not on your list. It lights your device and carries the tip like any request, and shows on Live as “Guest typed”.
          </p>
          {failed && <p role="alert" className="mt-1.5 text-sm text-red-700">We could not save that. Please try again.</p>}
        </div>
        {enabled !== null && <Switch checked={enabled} onChange={() => void toggle()} label="Let guests type their own song" disabled={saving} />}
      </div>
    </Card>
  )
}

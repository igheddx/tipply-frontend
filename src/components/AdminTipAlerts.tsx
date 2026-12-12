import { useEffect, useState } from 'react'
import { apiService } from '../services/api'
import { Card, Switch } from './ui'
import { PhoneAlerts } from './PhoneAlerts'

/**
 * Admin only: an alert on this phone for EVERY tip on the platform, until it is switched off. Two parts: the account switch
 * (kept on the server) and this device's permission to show alerts (the home-screen set-up, shared with refund alerts).
 */
export function AdminTipAlerts() {
  const [enabled, setEnabled] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const r = await apiService.get('/api/admin/tip-alerts')
        if (cancelled) return
        if (typeof r?.data?.enabled === 'boolean') setEnabled(r.data.enabled)
      } catch {
        // leave the switch off; it stays disabled until the state is known
        return
      }
      if (!cancelled) setLoaded(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async () => {
    const next = !enabled
    setEnabled(next)
    setError('')
    setSaving(true)
    const response = await apiService.put('/api/admin/tip-alerts', { enabled: next })
    setSaving(false)
    if (typeof response?.data?.enabled === 'boolean') setEnabled(response.data.enabled)
    else {
      setEnabled(!next)
      setError('Could not save. Please try again.')
    }
  }

  return (
    <div className="space-y-5">
      <Card title="Alert me for every tip" subtitle="Admin only. Every tip on the platform sends a banner to the devices below, until you switch this off.">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink-900">{enabled ? 'On: every tip alerts me' : 'Off'}</div>
            <p className="mt-0.5 text-xs text-ink-500">The banner shows the amount and the performer, never who tipped. Performers are not affected.</p>
          </div>
          <Switch checked={enabled} disabled={!loaded || saving} onChange={() => void toggle()} label="Alert me for every tip" />
        </div>
        {error && (
          <p className="mt-2 text-sm font-semibold text-red-700" role="alert">
            {error}
          </p>
        )}
      </Card>
      <PhoneAlerts title="Alerts on this device" subtitle="Add Tipwave to your Home Screen, then turn this on so tip alerts can reach this phone or tablet." />
    </div>
  )
}

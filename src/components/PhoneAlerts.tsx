import { useCallback, useEffect, useState } from 'react'
import { Banner, Button, Card, StatusChip } from './ui'
import {
  currentSubscription,
  disablePushAlerts,
  enablePushAlerts,
  getEnableFailure,
  getPushSupport,
  loadPushConfig,
  notificationPermission
} from '../utils/pushAlerts'

type PushState = 'loading' | 'unavailable' | 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on'

/** Lets the admin turn on phone alerts on this device. The wording is a prop because refunds and tips share the device set-up. */
export function PhoneAlerts({
  title = 'Phone alerts',
  subtitle = 'Get a banner on this phone or tablet when a performer asks for a refund.'
}: { title?: string; subtitle?: string } = {}) {
  const [state, setState] = useState<PushState>('loading')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const support = getPushSupport()
    if (support !== 'ready') {
      setState(support)
      return
    }
    const config = await loadPushConfig().catch(() => ({ enabled: false }))
    if (!config.enabled) return setState('unavailable')
    if (notificationPermission() === 'denied') return setState('blocked')
    setState((await currentSubscription()) && notificationPermission() === 'granted' ? 'on' : 'off')
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const toggle = async (turnOn: boolean) => {
    setBusy(true)
    setMessage(null)
    if (turnOn) {
      const result = await enablePushAlerts()
      if (result === 'denied') setMessage('Notifications were not allowed. You can allow them in this device’s settings.')
      else if (result === 'unavailable') setMessage('Phone alerts are not available yet.')
      else if (result === 'failed') setMessage(`Could not turn on alerts. ${getEnableFailure()}`.trim())
    } else {
      await disablePushAlerts().catch(() => undefined)
    }
    setBusy(false)
    await refresh()
  }

  return (
    <Card title={title} subtitle={subtitle}>
      {state === 'loading' && <p className="text-sm text-ink-500">Checking this device…</p>}
      {state === 'needs-install' && (
        <Banner tone="info" title="Add Tipwave to your Home Screen first">
          Apple only allows alerts for apps on the Home Screen. In Safari, tap Share, choose “Add to Home Screen”, then open Tipwave from the icon and come back here.
        </Banner>
      )}
      {state === 'unsupported' && <Banner tone="warning" title="This browser can’t show alerts">On Android use Chrome. On iPhone or iPad, add Tipwave to the Home Screen.</Banner>}
      {state === 'unavailable' && <p className="text-sm text-ink-500">Phone alerts are not available yet.</p>}
      {state === 'blocked' && <Banner tone="warning" title="Notifications are blocked">Allow notifications for Tipwave in this device’s settings, then come back.</Banner>}
      {state === 'off' && (
        <Button loading={busy} onClick={() => toggle(true)}>
          Turn on alerts on this device
        </Button>
      )}
      {state === 'on' && (
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip kind="active" label="Alerts are on for this device" />
          <Button variant="secondary" loading={busy} onClick={() => toggle(false)}>
            Turn off
          </Button>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-red-700" role="alert">{message}</p>}
    </Card>
  )
}

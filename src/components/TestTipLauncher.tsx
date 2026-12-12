import React from 'react'
import { Button } from './ui'
import { accountTerms } from '../utils/accountTerms'

export interface LaunchableDevice {
  id: string
  /** Hardware id. Preferred for the test page: a device's row id can equal another account's permanent tip link id (a device handed to a new owner), and the link wins. */
  uuid?: string
  nickname?: string
  serialNumber?: string
  isDeleted?: boolean
}

interface TestTipLauncherProps {
  performerName: string
  /** Needed for the "watch their Live screen" button */
  performerId?: string
  /** A service pro ("service") or business ("team") has no songs and no Live screen, so only the test tip page is offered */
  collectingFor?: string
  devices: LaunchableDevice[]
  /** Opens the test tip page for a device. Defaults to a new browser tab. */
  onLaunch?: (deviceId: string) => void
  /** Opens the view-only Live screen for the performer. Defaults to a new browser tab. */
  onWatch?: (performerId: string, performerName: string) => void
}

export const testTipPath = (deviceId: string) => `/admin/test-tip/${deviceId}`
/** The name is only for the label on the page; the screen itself is chosen by the id */
export const watchLivePath = (performerId: string, performerName: string) => `/admin/watch-live/${performerId}?n=${encodeURIComponent(performerName)}`

const openInNewTab = (deviceId: string) => {
  window.open(testTipPath(deviceId), '_blank', 'noopener')
}

const openWatchInNewTab = (performerId: string, performerName: string) => {
  window.open(watchLivePath(performerId, performerName), '_blank', 'noopener')
}

const label = (device: LaunchableDevice, index: number) => device.nickname?.trim() || (device.serialNumber ? `Device ${device.serialNumber}` : `Device ${index + 1}`)

/**
 * Admin only (Admin → Insights). Opens the performer's own tip page in test mode: tapping an amount fires that device's light (and its
 * sound, when it has sound on). Nothing is charged and no tip is saved. The page needs an admin sign-in, so a copied link does not work.
 */
const TestTipLauncher: React.FC<TestTipLauncherProps> = ({ performerName, performerId, collectingFor, devices, onLaunch = openInNewTab, onWatch = openWatchInNewTab }) => {
  const performer = accountTerms(collectingFor).performer
  const live = devices.filter(device => !device.isDeleted)

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h3 className="text-lg font-semibold text-ink-900">{performer ? 'Test and watch' : 'Test'}</h3>
      <p className="mt-1 text-sm text-ink-500">
        Opens {performerName}'s tip page in test mode, with their amounts and their light settings. Tapping an amount only fires the light, and the sound if
        their device has it on. Nothing is charged and nothing is saved against them.
        {performer && ' A test song request shows on their Live queue marked TEST at $0.'}
      </p>
      <h4 className="mt-4 text-sm font-semibold text-ink-900">Test the tip page</h4>
      {live.length === 0 ? (
        <p className="mt-3 text-sm italic text-ink-500">No device to test: this account has no active device.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {live.map((device, i) => (
            <Button key={device.id} variant="secondary" icon="qr" onClick={() => onLaunch(device.uuid || device.id)}>
              {live.length === 1 ? 'Launch test tip page' : `Launch test: ${label(device, i)}`}
            </Button>
          ))}
        </div>
      )}
      {performerId && performer && (
        <>
          <h4 className="mt-5 text-sm font-semibold text-ink-900">Watch their Live screen</h4>
          <p className="mt-1 text-sm text-ink-500">
            Opens the same Live screen {performerName} sees, updating as songs and tips come in, with no buttons that change anything. Sound and the
            new-request glow are only on your own screen.
          </p>
          <div className="mt-3">
            <Button variant="secondary" icon="music" onClick={() => onWatch(performerId, performerName)}>
              Watch {performerName}'s Live screen
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default TestTipLauncher

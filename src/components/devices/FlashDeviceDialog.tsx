import { useEffect, useState } from 'react'
import { Button, Modal } from '../ui'
import { apiService } from '../../services/api'

export interface FlashTarget {
  id: string
  /** What the person calls the device */
  name: string
}

type Step = 'idle' | 'sending' | 'asked' | 'unlit' | 'paused' | 'unreachable' | 'gone'

interface FlashDeviceDialogProps {
  target: FlashTarget | null
  onClose: () => void
  /** Called when the person says the light came on */
  onConfirmed?: () => void
}

/**
 * "Test the light": flashes the person's device and asks whether it lit. Right after adding a device it shows a wrong serial number
 * straight away (the device on the desk is not the one that was registered), instead of when the first tip goes nowhere.
 */
export function FlashDeviceDialog({ target, onClose, onConfirmed }: FlashDeviceDialogProps) {
  const [step, setStep] = useState<Step>('idle')

  // Each time it opens, start from the beginning
  useEffect(() => {
    if (target) setStep('idle')
  }, [target?.id])

  if (!target) return null

  const flash = async () => {
    setStep('sending')
    try {
      const result = await apiService.post(`/api/devices/${target.id}/flash`, {})
      const status = (result.data as { status?: string } | undefined)?.status
      if (result.error || !status) setStep('unreachable')
      else if (status === 'sent') setStep('asked')
      else if (status === 'paused') setStep('paused')
      else if (status === 'device_not_found' || status === 'venue_device') setStep('gone')
      else setStep('unreachable')
    } catch {
      setStep('unreachable')
    }
  }

  const retry = (
    <Button onClick={flash} loading={step === 'sending'}>
      Try again
    </Button>
  )

  return (
    <Modal
      open
      title="Test the light"
      onClose={onClose}
      footer={
        step === 'asked' ? undefined : step === 'idle' || step === 'sending' ? (
          <>
            <Button variant="ghost" onClick={onClose} disabled={step === 'sending'}>
              Not now
            </Button>
            <Button onClick={flash} loading={step === 'sending'}>
              Flash my device
            </Button>
          </>
        ) : step === 'unlit' || step === 'unreachable' ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            {retry}
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      {(step === 'idle' || step === 'sending') && (
        <p className="text-ink-700">
          We'll flash <strong>{target.name}</strong> now. Look at your device. This takes a few seconds, and nothing is charged.
        </p>
      )}

      {step === 'asked' && (
        <div>
          <p className="text-lg font-semibold text-ink-900">Did your device light up?</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => {
                onConfirmed?.()
                onClose()
              }}
            >
              Yes, it lit up
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setStep('unlit')}>
              No, nothing happened
            </Button>
          </div>
        </div>
      )}

      {step === 'unlit' && (
        <div className="space-y-3 text-ink-700">
          <p className="font-semibold text-ink-900">Let's find out why. Check these, then try again:</p>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              <strong>The serial number.</strong> It must match the one printed on the device exactly. If you typed a different one, remove this device and add it again with the right serial number.
            </li>
            <li>The device is plugged in and its light is not blinking. A blinking light means it has no connection yet; give it a minute to join the cellular network.</li>
            <li>The device is not paused.</li>
          </ul>
          <p className="text-sm text-ink-500">Still stuck? Email support@tipwave.live with the serial number.</p>
        </div>
      )}

      {step === 'paused' && <p className="text-ink-700">This device is paused, so it won't light up. Tap Resume on the device card, then test again.</p>}

      {step === 'unreachable' && <p className="text-ink-700">We couldn't reach the device just now. Check that it is powered and connected, then try again.</p>}

      {step === 'gone' && <p className="text-ink-700">That device isn't on your account any more. Close this and open Devices to see the ones you have.</p>}
    </Modal>
  )
}

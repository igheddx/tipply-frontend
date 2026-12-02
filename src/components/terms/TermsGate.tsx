import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageLoader } from '../ui/PageLoader'
import { termsApi, type TermsStatus } from '../../services/termsApi'
import { TermsScreen } from './TermsScreen'
import logger from '../../utils/logger'

/** The sign-in that was last found to have agreed, so moving between pages does not ask the server each time */
let checkedFor: string | null = null

/** For tests, and for signing out: forget what was checked */
export const resetTermsCheck = () => { checkedFor = null }

/**
 * Wraps the portal pages. Someone who has to agree to the current terms sees the terms screen first; everyone else goes straight through.
 * If the check itself cannot be made (a network problem) the person is let in rather than locked out: the check is made again at the
 * next sign-in or page load.
 */
export function TermsGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const [state, setState] = useState<'checking' | 'open' | TermsStatus>(token && checkedFor === token ? 'open' : 'checking')

  useEffect(() => {
    if (state !== 'checking') return
    let live = true
    termsApi.status()
      .then(result => {
        if (!live) return
        const status = result.data as TermsStatus | undefined
        if (status?.required && status.current) {
          setState(status)
        } else {
          checkedFor = token
          setState('open')
        }
      })
      .catch(error => {
        logger.warn('The terms check could not be made; continuing without it', error)
        if (live) setState('open')
      })
    return () => { live = false }
  }, [state, token])

  if (state === 'checking') return <PageLoader label="Loading…" />
  if (state === 'open') return <>{children}</>
  return (
    <TermsScreen
      status={state}
      onAgreed={() => { checkedFor = token; setState('open') }}
      onSignOut={() => {
        localStorage.removeItem('token')
        localStorage.removeItem('refreshToken')
        checkedFor = null
        navigate('/login')
      }}
    />
  )
}

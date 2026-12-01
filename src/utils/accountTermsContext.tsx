import { createContext, useContext, type ReactNode } from 'react'
import { accountTerms } from './accountTerms'

const Ctx = createContext(accountTerms(null))

/** Lets any screen inside the portal use the right words (show or service day) without passing the account kind down. */
export function AccountTermsProvider({ collectingFor, children }: { collectingFor?: string | null; children: ReactNode }) {
  return <Ctx.Provider value={accountTerms(collectingFor)}>{children}</Ctx.Provider>
}

export const useAccountTerms = () => useContext(Ctx)

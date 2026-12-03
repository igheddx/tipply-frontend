/** The version of the Tipper Terms and Tipper Privacy Notice on the website. Change it when those pages change. */
export const TIPPER_TERMS_VERSION = '1.0'

const SEEN_KEY = 'tipper_terms_seen'

/** The legal pages live on the website, not in the app: the test app points at the test website */
const websiteBase = () => (typeof window !== 'undefined' && window.location.hostname === 'apptest.tipwave.live' ? 'https://test.tipwave.live' : 'https://www.tipwave.live')

export const tipperTermsUrl = () => `${websiteBase()}/tipper-terms.html`
export const tipperPrivacyUrl = () => `${websiteBase()}/tipper-privacy.html`

/** Which version of the terms this phone has been shown, or null */
export const seenTipperTermsVersion = (): string | null => {
  try {
    return localStorage.getItem(SEEN_KEY)
  } catch {
    return null
  }
}

export const markTipperTermsSeen = (version: string = TIPPER_TERMS_VERSION) => {
  try {
    localStorage.setItem(SEEN_KEY, version)
  } catch {
    // Without storage the note may show again next visit; that is harmless
  }
}

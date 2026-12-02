import { apiService } from './api'

/** A published version of the terms, as people read it */
export interface TermsVersion {
  version: string
  effectiveDate: string
  /** A few plain points shown above the full text */
  summary: string[]
  body: string
}

export interface TermsStatus {
  /** They must agree to the current version before using the portal */
  required: boolean
  current: TermsVersion | null
  acceptedVersion: string | null
  acceptedAt: string | null
}

export interface TermsReportRow {
  profileId: string
  name: string
  email: string
  accountKind: string
  acceptedVersion: string | null
  acceptedAt: string | null
  source: string | null
  upToDate: boolean
}

export interface TermsReportPage {
  currentVersion: string | null
  rows: TermsReportRow[]
  /** All accounts matching the filter, not only the ones loaded */
  total: number
  /** All accounts that have to agree, whatever the filter */
  accounts: number
  upToDate: number
}

export interface TermsVersionRow {
  version: string
  effectiveDate: string
  publishedAt: string
  isCurrent: boolean
  agreed: number
}

export type TermsFilter = 'all' | 'current' | 'outstanding'

export const TERMS_REPORT_PAGE = 50

export const termsApi = {
  /** Public: the sign-up page links to it before there is an account */
  current: () => apiService.get('/api/terms/current'),
  status: () => apiService.get('/api/terms/status'),
  accept: (version: string) => apiService.post('/api/terms/accept', { version }),
  adminVersions: () => apiService.get('/api/admin/terms/versions'),
  adminCurrent: () => apiService.get('/api/admin/terms/current'),
  adminReport: (filter: TermsFilter, search: string, skip: number, take = TERMS_REPORT_PAGE) =>
    apiService.get(`/api/admin/terms/report?filter=${filter}&search=${encodeURIComponent(search)}&skip=${skip}&take=${take}`),
  publish: (v: { version: string; effectiveDate: string; summary: string; body: string }) => apiService.post('/api/admin/terms/versions', v)
}

import { API_BASE_URL } from '../utils/config';
import logger from '../utils/logger';
import { demoQuery } from '../utils/demoView';

interface ApiResponse<T> {
  data?: T
  error?: string
  status?: number
  raw?: any
  errorType?: 'timeout' | 'network' | 'validation' | 'authentication' | 'server' | 'unknown'
}

// Fetch with timeout utility
const fetchWithTimeout = async (url: string, options: RequestInit = {}, timeoutMs: number = 30000): Promise<Response> => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    })
    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof Error && error.name === 'AbortError') {
      const timeoutError = new Error(`Request timeout after ${timeoutMs}ms`)
      ;(timeoutError as any).isTimeout = true
      throw timeoutError
    }
    throw error
  }
}

/** Set when the server stopped accepting a signed-in person's session, so the sign-in screen can say so. */
export const SESSION_ENDED_KEY = 'session_ended'

/** Pages a signed-out person can be on without being sent anywhere */
const SIGNED_OUT_PATHS = ['/login', '/forgot-password', '/register', '/onboarding']

class ApiService {
  private refreshPromise: Promise<string | null> | null = null

  /**
   * The server rejected the saved session and the silent re-sign-in was refused too (the session expired, or the account was signed out
   * elsewhere). Forget it and go to the sign-in screen with a clear message, instead of leaving the page showing errors.
   * Sign-in and password calls are never treated this way: a wrong password is not an ended session.
   */
  private endSession(endpoint: string) {
    if (endpoint.startsWith('/api/auth/')) return
    try {
      localStorage.removeItem('token')
      localStorage.removeItem('refreshToken')
      sessionStorage.setItem(SESSION_ENDED_KEY, '1')
    } catch {
      // storage can be blocked; the redirect below still happens
    }
    if (typeof window === 'undefined') return
    if (SIGNED_OUT_PATHS.some(path => window.location.pathname.startsWith(path))) return
    window.location.assign('/login')
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    useApiKey: boolean = false
  ): Promise<ApiResponse<T>> {
    const url = `${API_BASE_URL}${endpoint}`
    const token = localStorage.getItem('token')
    const apiKey = useApiKey ? localStorage.getItem('xapikeyNoAccessToken') : null

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(apiKey && { 'x-api-key': apiKey }),
        ...options.headers,
      },
      ...options,
    }

    try {
      logger.log(`Making API request to: ${url}`)
      logger.log(`Request config:`, { method: config.method })
      logger.log(`Current hostname: ${window.location.hostname}`)
      logger.log(`API_BASE_URL: ${API_BASE_URL}`)
      logger.log(`Token exists: ${!!token}`)
      logger.log(`UseApiKey: ${useApiKey}`)
      
      const response = await fetchWithTimeout(url, config, 30000)
      
      if (response.status === 401) {
        // Try to refresh token (with guard against parallel refreshes)
        const refreshToken = localStorage.getItem('token')
        if (refreshToken) {
          try {
            // If a refresh is already in progress, wait for it
            if (this.refreshPromise) {
              const newToken = await this.refreshPromise
              if (newToken) {
                // Retry with the refreshed token
                const newConfig: RequestInit = {
                  ...config,
                  headers: {
                    ...config.headers,
                    Authorization: `Bearer ${newToken}`,
                  },
                }
                const retryResponse = await fetchWithTimeout(url, newConfig, 30000)
                if (retryResponse.ok) {
                  const data = await retryResponse.json()
                  return { data }
                }
              } else {
                this.endSession(endpoint)
              }
            } else {
              // Start a new refresh
              this.refreshPromise = (async () => {
                try {
                  const refreshResponse = await fetchWithTimeout(`${API_BASE_URL}/api/auth/refresh`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ refreshToken: localStorage.getItem('refreshToken') }),
                  }, 30000)

                  if (refreshResponse.ok) {
                    const refreshData = await refreshResponse.json()
                    const newToken = refreshData.accessToken
                    localStorage.setItem('token', newToken)
                    if (refreshData.refreshToken) {
                      localStorage.setItem('refreshToken', refreshData.refreshToken)
                    }
                    return newToken
                  }
                  return null
                } finally {
                  this.refreshPromise = null
                }
              })()

              const newToken = await this.refreshPromise
              if (newToken) {
                // Retry the original request with new token
                const newConfig: RequestInit = {
                  ...config,
                  headers: {
                    ...config.headers,
                    Authorization: `Bearer ${newToken}`,
                  },
                }

                const retryResponse = await fetch(url, newConfig)
                if (!retryResponse.ok) {
                  const errorData = await retryResponse.json().catch(() => ({}))
                  throw new Error(errorData.error || `HTTP ${retryResponse.status}: ${retryResponse.statusText}`)
                }

                const data = await retryResponse.json()
                return { data }
              }
              // The refresh was refused (not a network failure, which would have thrown): the session is over
              this.endSession(endpoint)
            }
          } catch (refreshError) {
            logger.error('Token refresh failed:', refreshError)
            return { error: 'Authentication failed while refreshing token.', status: 401, raw: refreshError }
          }
        }
      }
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = errorData.error || `HTTP ${response.status}: ${response.statusText}`
        let errorType: 'timeout' | 'network' | 'validation' | 'authentication' | 'server' | 'unknown' = 'unknown'

        if (response.status === 400) {
          errorType = 'validation'
        } else if (response.status === 401 || response.status === 403) {
          errorType = 'authentication'
        } else if (response.status >= 500) {
          errorType = 'server'
        }

        return { error: errorMessage, status: response.status, raw: errorData, errorType }
      }

      const data = await response.json()
      return { data, status: response.status }
    } catch (error) {
      logger.error('API request failed:', error)
      logger.error('Request URL was:', url)
      logger.error('Request config was:', config)

      // Classify the error
      let errorType: 'timeout' | 'network' | 'validation' | 'authentication' | 'server' | 'unknown' = 'unknown'
      let errorMessage = 'Unknown error occurred'

      if (error instanceof Error) {
        if ((error as any).isTimeout || error.message.includes('timeout')) {
          errorType = 'timeout'
          errorMessage = `Request timeout: ${error.message}`
        } else if (error.name === 'TypeError' || error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          errorType = 'network'
          errorMessage = 'Network error - unable to reach server. Please check your connection.'
        } else {
          errorMessage = error.message
        }
      }

      // Send error telemetry to backend
      try {
        await this.reportFrontendError({
          errorType,
          message: errorMessage,
          url,
          method: config.method || 'GET',
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          hostname: window.location.hostname,
        })
      } catch (telemetryError) {
        logger.log('Could not send error telemetry:', telemetryError)
      }

      return { error: errorMessage, errorType }
    }
  }

  // Profile endpoints
  async getProfile(): Promise<ApiResponse<any>> {
    return this.request('/api/profiles/me')
  }

  async updateProfile(profileData: any): Promise<ApiResponse<any>> {
    return this.request('/api/profiles/me', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    })
  }

  async getDashboardStats(): Promise<ApiResponse<any>> {
    return this.request(`/api/profiles/dashboard${demoQuery('?')}`)
  }

  // Device endpoints
  async addDevice(deviceData: { serialNumber: string; nickname?: string; isAllowSongRequest?: boolean }): Promise<ApiResponse<any>> {
    return this.request('/api/devices/add', {
      method: 'POST',
      body: JSON.stringify(deviceData),
    })
  }

  /** Reports one Wi-Fi setup attempt to the server log. Never contains the password. Failures here are ignored. */
  async logDeviceSetupAttempt(report: Record<string, unknown>): Promise<void> {
    try {
      await this.request('/api/devices/setup-log', { method: 'POST', body: JSON.stringify(report) })
    } catch {
      // diagnostics must never get in the way of setup
    }
  }

  async getDevices(): Promise<ApiResponse<any>> {
    return this.request('/api/devices/my-devices')
  }

  async getDeletedDevices(): Promise<ApiResponse<any>> {
    return this.request('/api/devices/my-deleted-devices')
  }

  async softDeleteDevice(deviceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/soft-delete`, {
      method: 'POST',
    })
  }

  async restoreDevice(deviceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/restore`, {
      method: 'POST',
    })
  }

  async checkUserStripeSetup(): Promise<ApiResponse<any>> {
    return this.request('/api/devices/check-stripe-setup')
  }

  async getDevice(deviceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}`)
  }

  async downloadQRCode(deviceId: string): Promise<Blob | null> {
    const token = localStorage.getItem('token')
    const url = `${API_BASE_URL}/api/devices/${deviceId}/qr`

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-cache'
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      return await response.blob()
    } catch (error) {
      logger.error('Failed to download QR code:', error)
      return null
    }
  }

  // Stripe endpoints
  async createConnectAccount(data: {
    serialNumber: string // Changed from deviceUuid to serialNumber
    firstName: string
    lastName: string
    email: string
  }): Promise<ApiResponse<any>> {
    return this.request('/api/stripe/connect-account', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true) // Use API key for onboarding
  }

  // accessToken: used during onboarding, before the performer's token is stored
  async getConnectAccountStatus(serialNumber: string, accessToken?: string): Promise<ApiResponse<any>> {
    return this.request(
      `/api/stripe/connect-account/${encodeURIComponent(serialNumber)}/status`,
      accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}
    )
  }

  async createConnectAccountForUser(deviceUuid: string, serialNumber: string): Promise<ApiResponse<any>> {
    logger.log('createConnectAccountForUser called with deviceUuid:', deviceUuid, 'serialNumber:', serialNumber)
    
    // Debug token state before making request
    const token = localStorage.getItem('token')
    logger.log('Token available for createConnectAccountForUser:', !!token)
    logger.log('Token length:', token?.length || 0)
    
    const result = await this.request('/api/stripe/create-connect-account', {
      method: 'POST',
      body: JSON.stringify({ deviceUuid, serialNumber }),
    })
    logger.log('createConnectAccountForUser result:', result)
    return result
  }



  // Auth endpoints
  async login(credentials: { email: string; password: string }): Promise<ApiResponse<any>> {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
  }

  async register(userData: {
    firstName: string
    lastName: string
    email: string
    password: string
  }): Promise<ApiResponse<any>> {
    return this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }, true) // Use API key for registration
  }

  async setPassword(password: string, email?: string): Promise<ApiResponse<any>> {
    if (email) {
      // Use onboarding endpoint with API key
      return this.request('/api/auth/set-password-onboarding', {
        method: 'POST',
        body: JSON.stringify({ password, email }),
      }, true) // Use API key for onboarding
    } else {
      // Use authenticated endpoint
      return this.request('/api/auth/set-password', {
        method: 'POST',
        body: JSON.stringify({ password }),
      })
    }
  }

  async createProfileOnboarding(profileData: {
    firstName: string
    lastName: string
    stageName?: string
    bio?: string
    email: string
    phone?: string
    password: string
    // Who the tips are collected for: a person (default) or a team
    collectingFor?: 'self' | 'service' | 'team'
    // The version of the Terms of Service they agreed to on the sign-up page
    acceptedTermsVersion?: string
    // Venue sign-up
    accountType?: 'venue'
    businessName?: string
    addressLine1?: string
    city?: string
    state?: string
    postalCode?: string
    venueType?: string
    timeZoneId?: string
    acceptTerms?: boolean
  }): Promise<ApiResponse<any>> {
    return this.request('/api/auth/create-profile-onboarding', {
      method: 'POST',
      body: JSON.stringify(profileData),
    }, true) // Use API key for onboarding
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  }

  // Onboarding-specific endpoints (with API key)
  async registerDeviceOnboarding(deviceData: {
    serialNumber: string // Changed from deviceUuid to serialNumber
    firstName: string
    lastName: string
    stageName?: string
    bio?: string
    email: string
    phone?: string
    nickname?: string
    isAllowSongRequest?: boolean
  }): Promise<ApiResponse<any>> {
    return this.request('/api/devices/register', {
      method: 'POST',
      body: JSON.stringify(deviceData),
    }, true) // Use API key for onboarding
  }

  // Debug endpoint to delete device for testing
  async deleteDeviceDebug(uuid: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/debug/${uuid}`, {
      method: 'DELETE',
    }, true) // Use API key for debug endpoint
  }

  // Check if device UUID exists
  async checkDeviceExists(uuid: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/check-exists/${uuid}`, {
      method: 'GET',
    }, true) // Use API key for onboarding
  }

  // Check if device UUID exists in the DetectedDevices table (only an available device, one not assigned to anyone, can be linked)
  async checkDetectedDevice(uuid: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/check-detected-device/${uuid}`, {
      method: 'GET',
    }, true) // Use API key for onboarding
  }

  // Check if device SerialNumber exists in the DetectedDevices table (only an available device, one not assigned to anyone, can be linked)
  async checkDetectedDeviceBySerialNumber(serialNumber: string): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/check-detected-device-serial/${serialNumber}`, {
      method: 'GET',
    }, true) // Use API key for onboarding
  }

  // Tip endpoints
  async submitTip(tipData: {
    deviceId: string
    userId: string
    amount: number
    effect: string
    duration: number
    paymentMethodId?: string
    stripeCustomerId?: string
    simulationBypassSecurity?: boolean
    songId?: string
    /** A song the guest typed because it is not on the list (sent instead of songId) */
    customSongText?: string
    requestorName?: string
    note?: string
    expectedSessionId?: string
  }): Promise<ApiResponse<any>> {
    logger.log('🎰 API SERVICE - Submitting tip with data:', tipData)
    const response = await this.request('/api/tips', {
      method: 'POST',
      body: JSON.stringify(tipData),
    })
    logger.log('🎰 API SERVICE - Tip submission response:', response)
    return response
  }

  // Dashboard metrics endpoints
  /**
   * skipStripe: leave Stripe out (fast). skipLifetime: ask Stripe only for the balances (about a second), not the lifetime total, which reads
   * every charge ever made and can take 10 to 20 seconds.
   */
  async getDashboardMetrics(profileId: string, options?: { skipStripe?: boolean; skipLifetime?: boolean }): Promise<ApiResponse<any>> {
    const flags = [options?.skipStripe ? 'skipStripe=true' : '', options?.skipLifetime ? 'skipLifetime=true' : ''].filter(Boolean)
    const qs = (flags.length ? `?${flags.join('&')}` : '') + demoQuery(flags.length ? '&' : '?')
    return this.request(`/api/tips/dashboard-metrics/${profileId}${qs}`)
  }

  async getRecentTips(profileId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tips/recent-tips/${profileId}${demoQuery('?')}`)
  }

  /** The performer's tips for a date range, with totals for everything that matches. `from` is inclusive, `to` exclusive. */
  async getTipHistory(
    profileId: string,
    filter: { from: Date; to: Date; deviceId?: string; status?: string; page?: number; pageSize?: number }
  ): Promise<ApiResponse<any>> {
    const q = new URLSearchParams({ from: filter.from.toISOString(), to: filter.to.toISOString() })
    if (filter.deviceId) q.set('deviceId', filter.deviceId)
    if (filter.status && filter.status !== 'all') q.set('status', filter.status)
    if (filter.page) q.set('page', String(filter.page))
    if (filter.pageSize) q.set('pageSize', String(filter.pageSize))
    return this.request(`/api/tips/history/${profileId}?${q.toString()}${demoQuery('&')}`)
  }

  async getFailedTips(): Promise<ApiResponse<any>> {
    return this.request(`/api/tips/failed-tips${demoQuery('?')}`)
  }

  // Whether production is in demo mode (fake money). Always false on test and dev.
  async getDemoMode(): Promise<ApiResponse<{ demoMode: boolean }>> {
    return this.request('/api/stripe-config/demo-mode')
  }

  async updateSongRequestSetting(deviceId: string, isAllowSongRequest: boolean): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/song-request`, {
      method: 'PUT',
      body: JSON.stringify({ isAllowSongRequest })
    })
  }

  /** "Ask for a song when an amount is tapped" for one of the performer's own devices (off by default) */
  async updateSongPromptSetting(deviceId: string, askForSongFirst: boolean): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/song-prompt`, {
      method: 'PUT',
      body: JSON.stringify({ askForSongFirst })
    })
  }

  async updateDevicePause(deviceId: string, isPaused: boolean): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/pause`, {
      method: 'PUT',
      body: JSON.stringify({ isPaused })
    })
  }

  async updateDeviceConfiguration(deviceId: string, config: { isSoundEnabled?: boolean, isRandomLightEffect?: boolean, effectConfiguration?: string, soundId?: number, soundVolume?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/devices/${deviceId}/configuration`, {
      method: 'PUT',
      body: JSON.stringify(config)
    })
  }

  // Password reset endpoints (public - no API key required)
  async forgotPassword(email: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, false) // No API key required for password reset
  }

  async validateResetCode(email: string, code: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/validate-reset-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }, false) // No API key required for password reset
  }

  // Onboarding email verification endpoint
  async sendOnboardingVerification(email: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/onboarding-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, false) // No API key required for onboarding verification
  }

  // Onboarding code validation endpoint
  async validateOnboardingCode(email: string, code: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/validate-onboarding-code', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }, false) // No API key required for onboarding verification
  }

  async resetPassword(email: string, code: string, newPassword: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    }, false) // No API key required for password reset
  }

  // Generic HTTP methods for admin endpoints
  async get(endpoint: string): Promise<ApiResponse<any>> {
    return this.request(endpoint, { method: 'GET' })
  }

  async post(endpoint: string, data?: any): Promise<ApiResponse<any>> {
    return this.request(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async put(endpoint: string, data?: any): Promise<ApiResponse<any>> {
    return this.request(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async uploadProfilePhoto(file: File): Promise<ApiResponse<any>> {
    const url = `${API_BASE_URL}/api/profiles/me/photo`
    const token = localStorage.getItem('token')

    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: formData,
      })

      if (response.status === 401) {
        const refreshToken = localStorage.getItem('refreshToken')
        if (refreshToken) {
          try {
            const refreshResponse = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ refreshToken }),
            })

            if (refreshResponse.ok) {
              const refreshData = await refreshResponse.json()
              localStorage.setItem('token', refreshData.token)
              if (refreshData.refreshToken) {
                localStorage.setItem('refreshToken', refreshData.refreshToken)
              }

              // Retry the original request
              const retryResponse = await fetch(url, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${refreshData.token}`,
                },
                body: formData,
              })

              if (retryResponse.ok) {
                return { data: await retryResponse.json() }
              }
              return { error: 'Failed to upload photo' }
            }
          } catch (refreshError) {
            logger.error('Token refresh failed:', refreshError)
            return { error: 'Authentication failed' }
          }
        }
        return { error: 'Unauthorized' }
      }

      if (response.ok) {
        return { data: await response.json() }
      }

      const errorData = await response.json()
      return { error: errorData.error || 'Failed to upload photo', status: response.status }
    } catch (error) {
      logger.error('Error uploading photo:', error)
      return { error: 'Upload failed' }
    }
  }

  async uploadPerformerProfilePhoto(file: File): Promise<ApiResponse<any>> {
    const token = localStorage.getItem('token')
    const refreshToken = localStorage.getItem('refreshToken')
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

    const refreshAuth = async (): Promise<string | null> => {
      if (!refreshToken) return null
      try {
        const refreshResponse = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        })
        if (!refreshResponse.ok) return null
        const refreshData = await refreshResponse.json()
        localStorage.setItem('token', refreshData.token)
        if (refreshData.refreshToken) {
          localStorage.setItem('refreshToken', refreshData.refreshToken)
        }
        return refreshData.token as string
      } catch (err) {
        logger.error('Token refresh failed:', err)
        return null
      }
    }

    const performAuthedJsonPost = async (endpoint: string, body: any, customToken?: string) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(customToken ? { Authorization: `Bearer ${customToken}` } : authHeaders),
      }

      const resp = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      })
      if (resp.status === 401) {
        const newToken = await refreshAuth()
        if (!newToken) return resp
        return await fetch(`${API_BASE_URL}${endpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${newToken}`,
          },
          body: JSON.stringify(body),
        })
      }
      return resp
    }

    try {
      // Pick the type from the file itself, not its name, so it always matches what the upload link was signed for
      const isPng = file.type === 'image/png'
      const extension = isPng ? 'png' : 'jpg'

      // 1) Get presigned URL
      const presignResponse = await performAuthedJsonPost('/api/profiles/profile-photo/presigned-url', {
        fileExtension: extension,
      })

      if (!presignResponse.ok) {
        const errorData = await presignResponse.json().catch(() => ({}))
        return { error: errorData.error || 'Failed to get upload URL', status: presignResponse.status }
      }

      const { presignedUrl } = await presignResponse.json()
      if (!presignedUrl) {
        return { error: 'Upload URL missing from response' }
      }

      // 2) Upload directly to S3 using presigned URL
      const s3UploadResponse = await fetch(presignedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': isPng ? 'image/png' : 'image/jpeg',
        },
        body: file,
      })

      if (!s3UploadResponse.ok) {
        return { error: 'Failed to upload file to storage', status: s3UploadResponse.status }
      }

      // 3) Confirm upload with backend
      const imageUrl = presignedUrl.split('?')[0]
      const confirmResponse = await performAuthedJsonPost('/api/profiles/profile-photo/confirm-upload', {
        imageUrl,
      })

      if (!confirmResponse.ok) {
        const errorData = await confirmResponse.json().catch(() => ({}))
        return { error: errorData.error || 'Failed to confirm upload', status: confirmResponse.status }
      }

      const confirmData = await confirmResponse.json()
      return { data: confirmData }
    } catch (error) {
      logger.error('Error uploading photo via presigned URL:', error)
      return { error: 'Upload failed' }
    }
  }

  async deletePerformerProfilePhoto(): Promise<ApiResponse<any>> {
    const token = localStorage.getItem('token')
    const refreshToken = localStorage.getItem('refreshToken')
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

    const refreshAuth = async (): Promise<string | null> => {
      if (!refreshToken) return null
      try {
        const refreshResponse = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        })
        if (!refreshResponse.ok) return null
        const refreshData = await refreshResponse.json()
        localStorage.setItem('token', refreshData.token)
        if (refreshData.refreshToken) {
          localStorage.setItem('refreshToken', refreshData.refreshToken)
        }
        return refreshData.token as string
      } catch (err) {
        logger.error('Token refresh failed:', err)
        return null
      }
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...authHeaders,
      }

      let response = await fetch(`${API_BASE_URL}/api/profiles/profile-photo`, {
        method: 'DELETE',
        headers,
      })

      if (response.status === 401) {
        const newToken = await refreshAuth()
        if (!newToken) return { error: 'Unauthorized' }
        response = await fetch(`${API_BASE_URL}/api/profiles/profile-photo`, {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${newToken}`,
          },
        })
      }

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        return { error: errorData.error || 'Failed to delete photo', status: response.status }
      }

      return { data: { success: true } }
    } catch (error) {
      logger.error('Error deleting profile photo:', error)
      return { error: 'Failed to delete photo' }
    }
  }

  async delete(endpoint: string): Promise<ApiResponse<any>> {
    return this.request(endpoint, { method: 'DELETE' })
  }

  async reportFrontendError(errorData: {
    errorType: string
    message: string
    url: string
    method: string
    timestamp: string
    userAgent: string
    hostname: string
  }): Promise<void> {
    try {
      await fetch(`${API_BASE_URL}/api/errors/client-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorData),
      })
    } catch (error) {
      logger.log('Failed to report frontend error:', error)
    }
  }
}

export const apiService = new ApiService()
export default apiService 
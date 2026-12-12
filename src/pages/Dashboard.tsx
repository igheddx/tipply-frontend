import logger from "../utils/logger";
import { PortalShell, type PortalNavItem } from '../components/portal/PortalShell'
import { HomeTab, type HomeData } from '../components/portal/HomeTab'
import { GuestSongsSwitch } from '../components/songs/GuestSongsSwitch'
import { BestShowBadge, BestShowCelebration } from '../components/shows/BestShow'
import { IntroduceTipwave } from '../components/introduce/IntroduceTipwave'
import { DisplayQrCode } from '../components/introduce/DisplayQrCode'
import { DemoBanner } from '../components/portal/DemoBanner'
import { QrCardDialog } from '../components/QrCardDialog'
import { TipsTimeline } from '../components/charts/TipsTimeline'
import { SongsSection } from '../components/insights/SongsSection'
import { TopSongCard } from '../components/insights/TopSongCard'
import { FlashDeviceDialog, type FlashTarget } from '../components/devices/FlashDeviceDialog'
import { Banner, Button, Card, DisclosureChevron, EmptyState, Modal, PageHeader, PageLoader, RefreshControl, RowMenu, StatusChip, Tabs, useFeedback } from '../components/ui'
import { BrandIcon, IconTile } from '../components/icons/BrandIcons'
import { Switch } from '../components/ui/Switch'
import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import apiService from '../services/api'
import SongManagement from '../components/SongManagement'
import SongRequestMonitor from '../components/SongRequestMonitor'
import TipsTab from '../components/portal/TipsTab'
import AlertsCard from '../components/portal/AlertsCard'
import { SessionBanner } from '../components/venue/SessionBanner'
import { RefundNoticeBanner } from '../components/portal/RefundNoticeBanner'
import { ShowCard } from '../components/shows/ShowCard'
import { RepeatCard } from '../components/repeat/RepeatCard'
import { RefundRequestsBanner } from '../components/refunds/RefundRequestsBanner'
import { ShowsList } from '../components/shows/ShowsList'
import { showApi } from '../services/showApi'
import { VenueInvites } from '../components/venue/VenueInvites'
import { VenueSection } from '../components/venue/VenueSection'
import { turnOffAlertsOnSignOut } from '../utils/pushAlerts'
import { API_BASE_URL } from '../utils/config'
import { setDemoModeOn, setShowDemoData, demoQuery } from '../utils/demoView'
import { DEFAULT_TIP_AMOUNTS, TIP_AMOUNT_COUNT, SOUND_OPTIONS, VOLUME_OPTIONS, DEFAULT_SOUND_ID, DEFAULT_SOUND_VOLUME, defaultEffectConfigForModel, effectConfigForModel, hasSoundChoice, remapEffectConfigByPosition, effectForAmount, buildEffectConfig } from '../utils/deviceConfig'
import TipButtonsCard from '../components/TipButtonsCard'
import DeviceSongPromptSwitch from '../components/DeviceSongPromptSwitch'
import { readyToPayOut } from '../utils/payouts'
import { TipLinkCard } from '../components/TipLinkCard'
import { loadStripeFigures } from '../utils/stripeFigures'
import { payoutStateFromStatus, startStripeSetup, type PayoutState } from '../utils/stripeSetup'
import { accountTerms } from '../utils/accountTerms'
import { AccountTermsProvider } from '../utils/accountTermsContext'
import AlertsPrompt from '../components/portal/AlertsPrompt'
import { TipwavePulse } from '../components/ui/TipwavePulse'

interface DashboardStats {
  /** The account's permanent tip page: it never changes when devices do */
  tipLinkUrl?: string | null
  /** False until the account can take payments; the link is then withheld */
  tipLinkReady?: boolean
  totalDevices: number
  activeDevices: number
  totalTipsReceived: number
  totalTipsCount: number
  todayTipsReceived: number
  todayTipsCount: number
  thisWeekTipsReceived: number
  thisWeekTipsCount: number
  thisMonthTipsReceived: number
  thisMonthTipsCount: number
  devices: DeviceSummary[]
  recentTips: TipSummary[]
}

interface DashboardMetrics {
  totalEarnings: number
  pendingPayouts: number
  pendingTips: number
  todaysTips: number
  /** Counted the same way as the amounts (charged and waiting tips), so an amount never shows beside "0 tips" */
  todaysTipsCount?: number
  thisWeekTips: number
  thisWeekTipsCount: number
  thisMonthTips: number
  thisMonthTipsCount?: number
  failedTips?: number
  failedTipsCount?: number
  lastMonthTips: number
  trendPercentage: number
  trendDirection: string
  stripeAvailableBalance: number
  stripeReadyToPayOut?: number
  stripeFuturePayouts: number
  stripeInTransit: number
  stripeLifetimeVolume: number
  uniqueTippersAllTime: number
  mostTippedDenomination: number
}

interface DeviceSummary {
  id: string
  uuid: string
  nickname: string
  isOnline: boolean
  totalTipsReceived: number
  totalTipsCount: number
  lastTipReceived: string
  qrCodeUrl: string
  /** The device the account's permanent tip link opens */
  isPrimary?: boolean
  isAllowSongRequest: boolean
  askForSongFirst?: boolean
  isSoundEnabled?: boolean
  isRandomLightEffect?: boolean
  soundId?: number
  soundVolume?: string
  isPaused?: boolean
  effectConfiguration?: string
  /** "prototype1" (3 lights, 1 sound) or "prototype3" (6 lights, 3 sounds, the default) */
  model?: string
}

interface TipSummary {
  id: string
  amount: number
  deviceId?: string
  deviceNickname?: string
  createdAt: string
  status: string
}

interface Device {
  id: string
  uuid: string
  nickname: string
  stripeAccountId?: string
  deletedAt?: string
}

interface WeeklyTipsSummary {
  weekStart: string
  totalAmount: number
  tipsCount: number
  uniqueTippers: number
  averageAmount: number
  maxAmount: number
}

interface HourlyTipsSummary {
  hour: number
  totalAmount: number
  tipsCount: number
  uniqueTippers: number
  averageAmount: number
  maxAmount: number
  denominationTotals: Record<string, number>
}

interface PerformerInsights {
  metrics: DashboardMetrics
  weeklyTips: WeeklyTipsSummary[]
  hourlyTips: HourlyTipsSummary[]
  timezoneLabel: string
  totalBalance: number
  futurePayouts: number
  inTransit: number
  uniqueTippersAllTime: number
  mostTippedDenomination: number
}

interface TipPoint {
  time: string
  amount: number
  timestamp: number
}

const INPUT = 'h-12 w-full rounded-xl border bg-white px-4 text-ink-900 placeholder:text-ink-400 transition-colors focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-500'

const Dashboard: React.FC = () => {
  const { toast } = useFeedback()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [recentTips, setRecentTips] = useState<TipSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab')
    return t && ['devices', 'tips', 'songs', 'introduce'].includes(t) ? t : 'overview'
  })
  // Shows (earnings per stretch of playing) appear only where the switch is on
  const [showsEnabled, setShowsEnabled] = useState(false)
  const [tipsView, setTipsView] = useState<'tips' | 'shows'>('tips')
  useEffect(() => {
    let cancelled = false
    void showApi.enabled().then(on => {
      if (cancelled) return
      setShowsEnabled(on)
      // Per-show earnings is how a performer thinks about a night, so the Tips tab opens on Shows (the list of every tip is one tap away)
      if (on) setTipsView('shows')
    })
    return () => {
      cancelled = true
    }
  }, [])
  const [showStripeAlert, setShowStripeAlert] = useState(false)
  const [stripeEnabledDevices, setStripeEnabledDevices] = useState<string[]>([])
  const [userProfile, setUserProfile] = useState<any>(null)
  const [tipAmountsSaving, setTipAmountsSaving] = useState(false)
  // The performer's own tip amounts (defaults until they change them)
  const tipAmounts: number[] = Array.isArray(userProfile?.tipAmounts) && userProfile.tipAmounts.length === TIP_AMOUNT_COUNT
    ? userProfile.tipAmounts
    : DEFAULT_TIP_AMOUNTS
  const [stripeMetricsLoading, setStripeMetricsLoading] = useState(true)
  const [insights, setInsights] = useState<PerformerInsights | null>(null)
  // Production only: the site is taking fake money, and whether the performer is looking at that demo data
  const [demoMode, setDemoMode] = useState(false)
  const [showDemo, setShowDemo] = useState(false)
  const [tipTimelinePoints, setTipTimelinePoints] = useState<TipPoint[]>([])
  // All the tips the chart could use, against how many it holds, so a very busy account says the chart shows only the newest
  const [tipTimelineTotal, setTipTimelineTotal] = useState<number | undefined>(undefined)
  // True until the charts' data (weekly totals and every tip) has arrived
  const [chartsLoading, setChartsLoading] = useState(true)
  
  const getDeviceSetupUrl = () => {
    const host = window.location.hostname.toLowerCase()
    if (host.includes('apptest')) {
      return 'https://apptest.tipwave.live/device-setup'
    }
    return 'https://app.tipwave.live/device-setup'
  }
  
  // Add Device Form States
  const [, setShowAddDeviceForm] = useState(false)
  const [addDeviceForm, setAddDeviceForm] = useState({
    serialNumber: '', // Changed from deviceUuid to serialNumber
    nickname: '',
    isAllowSongRequest: false as boolean | null
  })
  const [addDeviceErrors, setAddDeviceErrors] = useState<{[key: string]: string}>({})
  const [isAddingDevice, setIsAddingDevice] = useState(false)
  // The "Test the light" dialog: opens right after a device is added, and from each device's menu
  const [flashTarget, setFlashTarget] = useState<FlashTarget | null>(null)
  const [isValidatingAddDevice, setIsValidatingAddDevice] = useState(false)
  const [addDeviceValidationComplete, setAddDeviceValidationComplete] = useState(false)
  const [validatedDeviceUuid, setValidatedDeviceUuid] = useState<string>('')
  const [validatedSerialNumber, setValidatedSerialNumber] = useState<string>('')
  const [showStripeSetup, setShowStripeSetup] = useState(false)
  
  // Soft Delete States
  const [deletedDevices, setDeletedDevices] = useState<Device[]>([])
  const [showDeletedDevices, setShowDeletedDevices] = useState(false)
  const [isDeletingDevice, setIsDeletingDevice] = useState<string | null>(null)
  const [isRestoringDevice, setIsRestoringDevice] = useState<string | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deviceToDelete, setDeviceToDelete] = useState<DeviceSummary | null>(null)
  
  // Song Request Toggle States
  const [updatingSongRequest, setUpdatingSongRequest] = useState<string | null>(null)
  const [pausingDeviceId, setPausingDeviceId] = useState<string | null>(null)
  
  // Device Configuration States
  const [expandedDeviceConfig, setExpandedDeviceConfig] = useState<string | null>(null)
  const [updatingDeviceConfig, setUpdatingDeviceConfig] = useState<string | null>(null)
  
  // Song Request Monitoring States
  // Live is the screen itself, not a page of buttons: the tab (and the link in a tip alert, /dashboard?tab=monitor) opens it
  const [showMonitorFullscreen, setShowMonitorFullscreen] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'monitor')
  
  // Song Catalog Alert States
  const [, setShowSongCatalogAlert] = useState(false)
  const [songCatalogCount, setSongCatalogCount] = useState(0)
  const [qrCardOpen, setQrCardOpen] = useState(false)
  // Where Stripe set-up stands: no account yet, an account still waiting for details, or verified (found out in the background)
  const [payoutState, setPayoutState] = useState<PayoutState>('unknown')
  const [openingStripe, setOpeningStripe] = useState(false)

  useEffect(() => {
    if (!userProfile) return
    if (!userProfile.stripeAccountId) {
      setPayoutState('not_started')
      return
    }
    let cancelled = false
    void apiService.get('/api/stripe/profile-stripe-status').then(res => {
      if (!cancelled) setPayoutState(res.error ? 'unknown' : payoutStateFromStatus(res.data))
    })
    return () => {
      cancelled = true
    }
  }, [userProfile?.stripeAccountId])

  // One tap to Stripe's own page: set-up for a new account, "continue" for one Stripe is still waiting on
  const goToStripeSetup = async () => {
    if (openingStripe) return
    setOpeningStripe(true)
    const error = await startStripeSetup(apiService, !!userProfile?.stripeAccountId)
    if (error) {
      setOpeningStripe(false)
      toast(error, 'error')
    }
  }
  
  const navigate = useNavigate()

  useEffect(() => {
    // Check if user is authenticated
    const token = localStorage.getItem('token')
    if (!token) {
      logger.log('No authentication token found, redirecting to login')
      navigate('/login')
      return
    }

    // Fetch only profile and overview data on init - lazy-load tab data when selected
    const initDashboard = async () => {
      try {
        const startTime = performance.now()
        logger.log('🚀 [PERF] Dashboard init started')
        setLoading(true)
        
        // Get profile first
        let profileTime = performance.now()
        const profileResp = await apiService.getProfile()
        logger.log(`⏱️ [PERF] getProfile() took ${(performance.now() - profileTime).toFixed(0)}ms`)
        
        if (profileResp.error?.includes('401')) {
          localStorage.removeItem('token')
          localStorage.removeItem('refreshToken')
          navigate('/login')
          return
        }
        
        if (!profileResp.data) {
          setLoading(false)
          return
        }
        
        // A venue account has its own portal
        if (profileResp.data.accountType === 'venue') {
          navigate('/venue')
          return
        }

        setUserProfile(profileResp.data)
        const profileId = profileResp.data.id
        logger.log(`✅ [PERF] User profile set: ${profileId}`)

        // Is production in demo mode (fake money)? Fails quietly: no banner if we cannot tell.
        void apiService.getDemoMode().then(resp => {
          const on = resp.data?.demoMode === true
          setDemoModeOn(on)
          setDemoMode(on)
        })

        // ONLY fetch overview data on init (stats, metrics)
        // Time them individually to find the real bottleneck
        let statsTime = performance.now()
        const statsResp = await apiService.getDashboardStats()
        logger.log(`⏱️ [PERF] getDashboardStats() alone took ${(performance.now() - statsTime).toFixed(0)}ms`)

        let metricsTime = performance.now()
        // Fast path: skip Stripe metrics on initial load to avoid blocking UI
        const metricsResp = await apiService.getDashboardMetrics(profileId, { skipStripe: true })
        logger.log(`⏱️ [PERF] getDashboardMetrics(skipStripe=true) took ${(performance.now() - metricsTime).toFixed(0)}ms`)

        if (statsResp.data) {
          setStats(statsResp.data)
          logger.log(`✅ [PERF] Stats set: ${statsResp.data.devices?.length || 0} devices`)
        }

        if (metricsResp.data) {
          setMetrics(metricsResp.data)
          logger.log('✅ [PERF] Metrics set (without Stripe)')
        }

        // Check song catalog alert in background
        if (statsResp.data?.devices) {
          const devicesWithSongRequests = statsResp.data.devices.filter((device: DeviceSummary) => device.isAllowSongRequest)
          if (devicesWithSongRequests.length > 0) {
            try {
              let catalogTime = performance.now()
              const catalogResp = await fetch(`${API_BASE_URL}/api/songcatalog/my-songs/${profileId}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
              })
              if (catalogResp.ok) {
                const catalogData = await catalogResp.json()
                const count = catalogData.length || 0
                setSongCatalogCount(count)
                logger.log(`⏱️ [PERF] Song catalog check took ${(performance.now() - catalogTime).toFixed(0)}ms`)
                
                if (count === 0) {
                  const alertDismissed = localStorage.getItem(`songCatalogAlertDismissed_${profileId}`)
                  if (!alertDismissed) {
                    setShowSongCatalogAlert(true)
                  }
                }
              }
            } catch (error) {
              logger.error('Error checking song catalog:', error)
            }
          }
        }

        // Don't wait for Stripe check - do it in background after loading complete
        // This was blocking the init!
        if (profileResp.data.stripeAccountId) {
          let stripeTime = performance.now()
          apiService.getDevices()
            .then(devicesResp => {
              if (devicesResp.data?.length > 0) {
                return apiService.getConnectAccountStatus(devicesResp.data[0].uuid)
                  .then(statusResp => {
                    if (statusResp.data) {
                      const verificationStatus = statusResp.data.VerificationStatus || statusResp.data.verificationStatus || 'unknown'
                      if (verificationStatus.toLowerCase() === 'verified') {
                        setStripeEnabledDevices(devicesResp.data.map((d: any) => d.uuid))
                      }
                    }
                    logger.log(`⏱️ [PERF] Background Stripe check took ${(performance.now() - stripeTime).toFixed(0)}ms`)
                  })
              }
            })
            .catch(error => logger.error('Error checking Stripe status:', error))
        }

        setLoading(false)
        logger.log(`🎉 [PERF] Dashboard init complete in ${(performance.now() - startTime).toFixed(0)}ms`)

        // Background fetch: the Stripe amounts. Nothing else on the page waits for them.
        void loadStripeFigures(profileId, setMetrics, setStripeMetricsLoading)

        // Background fetch: load insights data for charts
        try {
          const insightsStart = performance.now()
          const timezoneOffset = new Date().getTimezoneOffset()
          const response = await fetch(
            `${API_BASE_URL}/api/tips/insights/${profileId}?timezoneOffsetMinutes=${timezoneOffset}&skipStripe=true${demoQuery('&')}`,
            {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          )

          if (response.ok) {
            const data = await response.json()
            setInsights(data)
            logger.log(`⏱️ [PERF] Insights data loaded in ${(performance.now() - insightsStart).toFixed(0)}ms`)
          }

          const timelineResp = await fetch(
            `${API_BASE_URL}/api/tips/tips-timeline/${profileId}?limit=2000${demoQuery('&')}`,
            {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            }
          )

          if (timelineResp.ok) {
            const headerTotal = parseInt(timelineResp.headers.get('X-Total-Count') ?? '', 10)
            setTipTimelineTotal(Number.isFinite(headerTotal) ? headerTotal : undefined)
            const timelineData = await timelineResp.json()
            const points: TipPoint[] = timelineData.map((tip: any) => {
              const timestamp = new Date(tip.createdAt).getTime()
              return {
                time: new Date(timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
                amount: tip.amount,
                timestamp
              }
            })
            points.sort((a, b) => a.timestamp - b.timestamp)
            setTipTimelinePoints(points)
          }
        } catch (e) {
          logger.warn('Skipping insights data due to error:', e)
        } finally {
          setChartsLoading(false)
        }
      } catch (error) {
        logger.error('Error initializing dashboard:', error)
        setLoading(false)
        setStripeMetricsLoading(false)
      }
    }

    initDashboard()
  }, [navigate])

  // Refresh data when tab changes
  useEffect(() => {
    if (!userProfile?.id) return

    const refreshData = async () => {
      const profileId = userProfile.id
      
      switch (activeTab) {
        case 'overview':
          // Avoid redundant heavy call: if we already have metrics, skip.
          // If not loaded yet (e.g., direct tab switch), fetch fast path without Stripe.
          if (!metrics) {
            const metricsResp = await apiService.getDashboardMetrics(profileId, { skipStripe: true })
            if (metricsResp.data) setMetrics(metricsResp.data)
          }
          break
          
        case 'devices':
          // Lazy-load devices tab data if not already loaded
          if (!stats?.devices) {
            const statsResp = await apiService.getDashboardStats()
            if (statsResp.data) setStats(statsResp.data)
          }
          break
          
        case 'tips':
          // Lazy-load tips if not already loaded
          if (recentTips.length === 0) {
            const tipsResp = await apiService.getRecentTips(profileId)
            if (tipsResp.data) {
              setRecentTips(tipsResp.data.map((tip: any) => ({
                id: tip.id,
                amount: tip.amount,
                deviceId: tip.deviceId,
                createdAt: tip.createdAt,
                status: tip.status
              })))
            }
          }
          break
          
        case 'deletedDevices':
          // Lazy-load deleted devices if not already loaded
          if (deletedDevices.length === 0) {
            const deletedResp = await apiService.getDeletedDevices()
            if (deletedResp.data) setDeletedDevices(deletedResp.data)
          }
          break
          
        default:
          break
      }
    }

    refreshData()
  }, [activeTab, userProfile?.id, stats?.devices, recentTips.length, deletedDevices.length])

  const handleLogout = async () => {
    await turnOffAlertsOnSignOut()
    localStorage.removeItem('token')
    localStorage.removeItem('refreshToken')
    navigate('/login')
  }

  // Removed checkKycResult function

  // Switch between real tips and demo (fake money) tips, then reload everything that shows tips
  const handleShowDemoChange = async () => {
    const next = !showDemo
    setShowDemoData(next)
    setShowDemo(next)
    setRecentTips([])
    await refreshDashboard()
  }

  const quietRefreshRef = useRef(false)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  // The Refresh button on Home and Tips: reloads the numbers and tip lists while the page stays on screen
  const refreshPage = async () => {
    setRefreshing(true)
    quietRefreshRef.current = true
    try {
      await refreshDashboard()
      setUpdatedAt(new Date())
    } finally {
      quietRefreshRef.current = false
      setRefreshing(false)
    }
  }

  // Optimized refresh function that doesn't make redundant getProfile() calls
  const refreshDashboard = async () => {
    try {
      if (!quietRefreshRef.current) setLoading(true)
      
      // Only fetch what actually changed - don't re-fetch profile
      // Just refresh the volatile data: stats, metrics, tips, deleted devices, devices
      const profileId = userProfile?.id
      if (!profileId) {
        logger.warn('No profile ID available for refresh')
        return
      }

      const token = localStorage.getItem('token')
      const timezoneOffset = new Date().getTimezoneOffset()

      // Parallelize all refreshes at once
      const [statsResp, metricsResp, tipsResp, deletedResp, devicesResp, insightsResp, timelineResp] = await Promise.all([
        apiService.getDashboardStats(),
        apiService.getDashboardMetrics(profileId, { skipStripe: true }),
        apiService.getRecentTips(profileId),
        apiService.getDeletedDevices(),
        apiService.getDevices(),
        fetch(`${API_BASE_URL}/api/tips/insights/${profileId}?timezoneOffsetMinutes=${timezoneOffset}&skipStripe=true${demoQuery('&')}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        ),
        fetch(`${API_BASE_URL}/api/tips/tips-timeline/${profileId}?limit=2000${demoQuery('&')}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        )
      ])

      if (statsResp.data) {
        setStats(statsResp.data)
      }

      if (metricsResp.data) {
        // This answer leaves Stripe out, so keep the Stripe amounts already on screen until the new ones arrive
        setMetrics(prev => prev ? {
          ...metricsResp.data,
          stripeAvailableBalance: prev.stripeAvailableBalance,
          stripeReadyToPayOut: prev.stripeReadyToPayOut,
          stripeFuturePayouts: prev.stripeFuturePayouts,
          stripeInTransit: prev.stripeInTransit,
          stripeLifetimeVolume: prev.stripeLifetimeVolume,
          totalEarnings: prev.totalEarnings,
          pendingPayouts: prev.pendingPayouts,
        } : metricsResp.data)
      }

      if (tipsResp.data) {
        setRecentTips(tipsResp.data.map((tip: any) => ({
          id: tip.id,
          amount: tip.amount,
          deviceId: tip.deviceId,
          createdAt: tip.createdAt,
          status: tip.status
        })))
      }

      if (deletedResp.data) {
        setDeletedDevices(deletedResp.data)
      }

      if (insightsResp.ok) {
        const insightsData = await insightsResp.json()
        setInsights(insightsData)
      }

      if (timelineResp.ok) {
        const headerTotal = parseInt(timelineResp.headers.get('X-Total-Count') ?? '', 10)
        setTipTimelineTotal(Number.isFinite(headerTotal) ? headerTotal : undefined)
        const timelineData = await timelineResp.json()
        const points: TipPoint[] = timelineData.map((tip: any) => {
          const timestamp = new Date(tip.createdAt).getTime()
          return {
            time: new Date(timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            amount: tip.amount,
            timestamp
          }
        })
        points.sort((a, b) => a.timestamp - b.timestamp)
        setTipTimelinePoints(points)
      }

      // Update Stripe status if we have devices
      if (userProfile?.stripeAccountId && devicesResp.data?.length > 0) {
        try {
          const statusResp = await apiService.getConnectAccountStatus(devicesResp.data[0].uuid)
          if (statusResp.data) {
            const verificationStatus = statusResp.data.VerificationStatus || statusResp.data.verificationStatus || 'unknown'
            if (verificationStatus.toLowerCase() === 'verified') {
              setStripeEnabledDevices(devicesResp.data.map((d: any) => d.uuid))
            }
          }
        } catch (error) {
          logger.error('Error checking Stripe status on refresh:', error)
        }
      }

      // The Stripe amounts follow in the background; the refresh does not wait for them
      void loadStripeFigures(profileId, setMetrics, setStripeMetricsLoading)

      logger.log('✅ Dashboard refresh complete')
    } catch (error) {
      logger.error('Error refreshing dashboard:', error)
    } finally {
      setLoading(false)
    }
  }

  const dismissStripeAlert = () => {
    setShowStripeAlert(false)
  }

  // Add Device Functions
  const handleAddDeviceClick = () => {
    setShowAddDeviceForm(true)
    setActiveTab('addDevice')
  }

  const handleStripeConnect = async () => {
    if (!userProfile) {
      setAddDeviceErrors({ submit: 'User profile not found. Please refresh and try again.' })
      return
    }

    if (!validatedDeviceUuid || !validatedSerialNumber) {
      setAddDeviceErrors({ submit: 'Device UUID not found. Please validate the device serial number first.' })
      return
    }

    logger.log('🔍 [DEBUG] Using validated device UUID for Stripe Connect:', validatedDeviceUuid)
    logger.log('🔍 [DEBUG] Using validated serial number for Stripe Connect:', validatedSerialNumber)

    setIsAddingDevice(true)
    try {
      logger.log('Starting Stripe Connect setup for authenticated user:', userProfile.email)
      logger.log('Using validated device UUID:', validatedDeviceUuid)
      logger.log('Using validated serial number:', validatedSerialNumber)
      
      const token = localStorage.getItem('token')
      logger.log('Token exists:', !!token)
      logger.log('Token length:', token?.length || 0)
      
      // Decode token to check role and expiry
      if (token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]))
          logger.log('Token payload:', payload)
          logger.log('User role:', payload.role)
          logger.log('Token expires:', new Date(payload.exp * 1000))
        } catch (e) {
          logger.error('Error decoding token:', e)
        }
      }
      
      // Use the UUID-based endpoint with JWT authentication
      // The UUID comes from the device validation step
      const result = await apiService.createConnectAccountForUser(validatedDeviceUuid, validatedSerialNumber)
      
      logger.log('CreateConnectAccount response:', result)

      if (result.error) {
        throw new Error(result.error)
      }

      // Check if device already has Stripe Connect account (inherited)
      if (result.data?.requiresOnboarding === false) {
        logger.log('Device already linked to existing Stripe account:', result.data.stripeAccountId)
        logger.log('Success:', result.data.message || 'Device successfully linked to existing Stripe account!')
        
        // Refresh the devices list to show the updated device
        await refreshDashboard()
        setActiveTab('devices')
        return // Exit early - no onboarding needed
      }

      // Handle new Stripe account creation - requires onboarding
      if (result.data?.onboardingUrl && result.data?.requiresOnboarding !== false) {
        logger.log('Redirecting to Stripe onboarding URL:', result.data.onboardingUrl)
        window.location.href = result.data.onboardingUrl
        return // Exit early since we're redirecting
      } 
      
      // Check if we got an async processing response (fallback)
      if (result.data?.status === 'processing') {
        logger.log('Received processing status, but we need serial number for polling...')
        logger.log('This case might need additional handling for UUID-based polling')
        throw new Error('Async processing not yet supported for UUID-based requests')
      }
      
      // If no clear response, this is an error
      throw new Error('Unexpected response from Stripe Connect setup')

    } catch (error) {
      logger.error('Error setting up Stripe Connect:', error)
      setAddDeviceErrors({ submit: `Failed to setup Stripe Connect: ${error instanceof Error ? error.message : 'Unknown error'}` })
    } finally {
      setIsAddingDevice(false)
    }
  }



  const handleBackToDashboard = () => {
    setShowAddDeviceForm(false)
    setShowStripeSetup(false)
    setActiveTab('overview')
    setAddDeviceForm({ serialNumber: '', nickname: '', isAllowSongRequest: false })
    setAddDeviceErrors({})
    setAddDeviceValidationComplete(false)
    setIsValidatingAddDevice(false)
    setValidatedDeviceUuid('')
    setValidatedSerialNumber('')
  }

  const handleAddDeviceInputChange = (field: string, value: string) => {
    setAddDeviceForm(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (addDeviceErrors[field]) {
      setAddDeviceErrors(prev => ({ ...prev, [field]: '' }))
    }
    
    // Reset device validation state when device UUID changes
    if (field === 'serialNumber') {
      setAddDeviceValidationComplete(false)
      setIsValidatingAddDevice(false)
      setValidatedDeviceUuid('')
      setValidatedSerialNumber('')
    }
  }

  const validateAddDeviceForm = () => {
    const errors: {[key: string]: string} = {}
    
    if (!addDeviceForm.serialNumber.trim()) {
      errors.serialNumber = 'Serial Number is required'
    }
    
    if (!addDeviceForm.nickname.trim()) {
      errors.nickname = 'Device nickname is required'
    }
    
    if (addDeviceForm.isAllowSongRequest === null) {
      errors.isAllowSongRequest = 'Please select whether to enable song requests'
    }
    
    setAddDeviceErrors(errors)
    return Object.keys(errors).length === 0
  }

  const validateAddDeviceDetectedDevice = async () => {
    const serialNumber = addDeviceForm.serialNumber.trim()
    
    if (!serialNumber) {
      return { isValid: false, error: 'Serial Number is required' }
    }
    
    setIsValidatingAddDevice(true)
    setAddDeviceValidationComplete(false)
    
    try {
      const result = await apiService.checkDetectedDeviceBySerialNumber(serialNumber)
      
      if (result.error) {
        const errorMessage = result.error || 'Failed to validate serial number'
        setAddDeviceErrors(prev => ({ ...prev, serialNumber: errorMessage }))
        setAddDeviceValidationComplete(true)
        setIsValidatingAddDevice(false)
        return { isValid: false, error: errorMessage }
      }
      
      if (!result.data?.exists) {
        const errorMessage = result.data?.message || 'Serial Number not found or device is not available for registration'
        setAddDeviceErrors(prev => ({ ...prev, serialNumber: errorMessage }))
        setAddDeviceValidationComplete(true)
        setIsValidatingAddDevice(false)
        setValidatedDeviceUuid('')
        setValidatedSerialNumber('')
        return { isValid: false, error: errorMessage }
      }
      
      // Store the validated device UUID and serial number
      const deviceUuid = result.data?.detectedDevice?.uuid
      if (deviceUuid) {
        setValidatedDeviceUuid(deviceUuid)
        setValidatedSerialNumber(serialNumber) // Store the serial number we used for validation
      }
      
      // Clear any existing errors
      setAddDeviceErrors(prev => ({ ...prev, serialNumber: '' }))
      setAddDeviceValidationComplete(true)
      setIsValidatingAddDevice(false)
      return { isValid: true, error: null, deviceUuid }
    } catch (err) {
      const errorMessage = 'Failed to validate serial number'
      setAddDeviceErrors(prev => ({ ...prev, serialNumber: errorMessage }))
      setAddDeviceValidationComplete(true)
      setIsValidatingAddDevice(false)
      return { isValid: false, error: errorMessage }
    }
  }

  const handleAddDeviceSubmit = async () => {
    if (!validateAddDeviceForm()) {
      return
    }

    // Validate device exists in DetectedDevices table
    if (!addDeviceValidationComplete || !!addDeviceErrors.serialNumber) {
      // Re-validate if not already validated
      if (addDeviceForm.serialNumber.trim()) {
        const validation = await validateAddDeviceDetectedDevice()
        if (!validation.isValid) {
          return
        }
      } else {
        setAddDeviceErrors(prev => ({ ...prev, serialNumber: 'Serial Number is required' }))
        return
      }
    }

    setIsAddingDevice(true)
    try {
      // Add the device directly - no need to check KYC/Stripe status first
      // Users can add devices (including soft-deleted ones) at any time
      // The backend will enforce authorization
      await addDeviceToUser()
      
    } catch (error) {
      logger.error('Error adding device:', error)
      setAddDeviceErrors({ submit: 'Failed to add device. Please try again.' })
    } finally {
      setIsAddingDevice(false)
    }
  }

  const addDeviceToUser = async () => {
    try {
      const response = await apiService.addDevice({
        serialNumber: addDeviceForm.serialNumber,
        nickname: addDeviceForm.nickname,
        isAllowSongRequest: addDeviceForm.isAllowSongRequest || false
      })
      
      if (response.error) {
        throw new Error(response.error)
      }
      
      // Check if Stripe setup is required
      if (response.data?.requiresStripeSetup) {
        // Device added but needs Stripe Connect setup
        logger.log('Device added, Stripe setup required:', response.data.stripeSetupMessage)
        
        // Show the existing Stripe setup flow
        setShowStripeSetup(true)
        return
      }

      // Success! Device added and ready (either inherited Stripe or no Stripe needed)
      logger.log('✅ Device added successfully:', response.data)
      const addedName = addDeviceForm.nickname.trim() || 'your new device'
      const addedId = (response.data as { deviceId?: string } | undefined)?.deviceId
      
      // Clear form first
      setShowAddDeviceForm(false)
      setAddDeviceForm({ serialNumber: '', nickname: '', isAllowSongRequest: false })
      setAddDeviceErrors({})
      setAddDeviceValidationComplete(false)
      setIsValidatingAddDevice(false)
      setValidatedDeviceUuid('')
      setValidatedSerialNumber('')
      
      // Force a complete refresh with single efficient call
      logger.log('🔄 Refreshing dashboard stats...')
      await refreshDashboard()
      
      // Switch to devices tab to show the newly added device
      setActiveTab('devices')
      // Flash it right away: a wrong serial number shows up now, not when the first tip goes nowhere
      if (addedId) setFlashTarget({ id: addedId, name: addedName })
      
      logger.log('✅ Refresh complete. Device should now be visible.')
      
    } catch (error) {
      logger.error('Error adding device:', error)
      setAddDeviceErrors({ submit: 'Failed to add device. Please try again.' })
    }
  }

  const [settingPrimary, setSettingPrimary] = useState<string | null>(null)
  // Which device the permanent tip link opens (its lights play on tips)
  const makePrimary = async (deviceId: string) => {
    setSettingPrimary(deviceId)
    const res = await apiService.put(`/api/devices/${deviceId}/primary`, {})
    setSettingPrimary(null)
    if (res.error) {
      toast(res.error, 'error')
      return
    }
    setStats(prev => (prev ? { ...prev, devices: prev.devices.map(d => ({ ...d, isPrimary: d.id === deviceId })) } : prev))
    toast('Your tip link now opens this device', 'success')
  }

  const fetchDeletedDevices = async () => {
    try {
      const response = await apiService.getDeletedDevices()
      if (response.data) {
        setDeletedDevices(response.data)
      }
    } catch (error) {
      logger.error('Error fetching deleted devices:', error)
    }
  }

  const handleSoftDeleteDevice = async (device: DeviceSummary) => {
    setDeviceToDelete(device)
    setShowDeleteModal(true)
  }

  const confirmDeleteDevice = async () => {
    if (!deviceToDelete) return

    setIsDeletingDevice(deviceToDelete.id)
    try {
      const response = await apiService.softDeleteDevice(deviceToDelete.id)
      if (response.data) {
        // Refresh both active and deleted devices
        await refreshDashboard()
        setShowDeleteModal(false)
        setDeviceToDelete(null)
        // A venue's device can be linked to performers: say that they were told it is no longer linked
        const told = (response.data as { performersNotified?: number; message?: string })
        if (told.performersNotified && told.performersNotified > 0 && told.message) toast(told.message, 'success')
      } else {
        toast('Failed to delete device: ' + (response.error || 'Unknown error'), 'error')
      }
    } catch (error) {
      logger.error('Error deleting device:', error)
      toast('Error deleting device', 'error')
    } finally {
      setIsDeletingDevice(null)
    }
  }

  const cancelDeleteDevice = () => {
    setShowDeleteModal(false)
    setDeviceToDelete(null)
  }

  const handleRestoreDevice = async (deviceId: string) => {
    setIsRestoringDevice(deviceId)
    try {
      const response = await apiService.restoreDevice(deviceId)
      if (response.data) {
        // Refresh both active and deleted devices
        await refreshDashboard()
      } else {
        toast('Failed to restore device: ' + (response.error || 'Unknown error'), 'error')
      }
    } catch (error) {
      logger.error('Error restoring device:', error)
      toast('Error restoring device', 'error')
    } finally {
      setIsRestoringDevice(null)
    }
  }

  const toggleDeletedDevices = () => {
    setShowDeletedDevices(!showDeletedDevices)
    if (!showDeletedDevices) {
      fetchDeletedDevices()
    }
  }

  const toggleSongRequestSetting = async (device: DeviceSummary) => {
    setUpdatingSongRequest(device.id)
    try {
      const newSetting = !device.isAllowSongRequest
      
      const response = await apiService.updateSongRequestSetting(device.id, newSetting)

      if (response.data) {
        // Update the device in the stats state
        setStats(prevStats => {
          if (!prevStats) return prevStats
          return {
            ...prevStats,
            devices: prevStats.devices.map(d => 
              d.id === device.id 
                ? { ...d, isAllowSongRequest: newSetting }
                : d
            )
          }
        })
      } else {
        toast('Failed to update song request setting: ' + (response.error || 'Unknown error'), 'error')
      }
    } catch (error) {
      logger.error('Error updating song request setting:', error)
      toast('Error updating song request setting', 'error')
    } finally {
      setUpdatingSongRequest(null)
    }
  }

  const toggleDevicePause = async (deviceId: string) => {
    const device = stats?.devices.find(d => d.id === deviceId)
    if (!device) return
    const newPaused = !device.isPaused
    setPausingDeviceId(deviceId)
    try {
      const response = await apiService.updateDevicePause(deviceId, newPaused)
      if (response.data?.success) {
        setStats(prevStats => prevStats && {
          ...prevStats,
          devices: prevStats.devices.map(d => (d.id === deviceId ? { ...d, isPaused: newPaused } : d))
        })
      } else {
        toast('Failed to update device: ' + (response.error || 'Unknown error'), 'error')
      }
    } catch (error) {
      logger.error('Error updating device pause state:', error)
      toast('Error updating device pause state', 'error')
    } finally {
      setPausingDeviceId(null)
    }
  }

  const updateDeviceConfiguration = async (
    deviceId: string,
    isSoundEnabled: boolean,
    isRandomLightEffect: boolean,
    effectConfig: Record<string, string>,
    soundId: number = DEFAULT_SOUND_ID,
    soundVolume: string = DEFAULT_SOUND_VOLUME
  ) => {
    setUpdatingDeviceConfig(deviceId)
    try {
      logger.log('📤 Sending device configuration update:', { deviceId, isSoundEnabled, isRandomLightEffect, effectConfig })
      const response = await apiService.updateDeviceConfiguration(deviceId, {
        isSoundEnabled,
        isRandomLightEffect,
        soundId,
        soundVolume,
        effectConfiguration: JSON.stringify(effectConfig)
      })

      logger.log('📥 Device configuration response:', response)
      if (response.data && response.data.success) {
        logger.log('✅ Device configuration updated successfully:', response.data)
        // Update the device in the stats state immediately
        setStats(prevStats => {
          if (!prevStats) return prevStats
          logger.log('📝 Before state update - devices:', prevStats.devices.map(d => ({ id: d.id, sound: d.isSoundEnabled, random: d.isRandomLightEffect })))
          const newDevices = prevStats.devices.map(d => {
            if (d.id === deviceId) {
              logger.log(`✏️ Updating device ${d.id}: sound ${d.isSoundEnabled} → ${isSoundEnabled}, random ${d.isRandomLightEffect} → ${isRandomLightEffect}`)
              return { ...d, isSoundEnabled, isRandomLightEffect, soundId, soundVolume, effectConfiguration: JSON.stringify(effectConfig) }
            } else {
              logger.log(`⏭️ Skipping device ${d.id} (not matching ${deviceId})`)
              return d
            }
          })
          logger.log('📝 After state update - devices:', newDevices.map(d => ({ id: d.id, sound: d.isSoundEnabled, random: d.isRandomLightEffect })))
          return {
            ...prevStats,
            devices: newDevices
          }
        })
        // Don't refetch - trust the local state and the server response which confirmed the update
        logger.log('✅ Device configuration persisted in state. Skipping refetch to avoid race conditions.')
      } else {
        logger.error('❌ Failed to update device configuration - response:', response)
        logger.error('Response data:', response.data)
        logger.error('Response error:', response.error)
        logger.error('Response status:', response.status)
        toast('Failed to update device configuration: ' + (response.error || 'Unknown error'), 'error')
      }
    } catch (error) {
      logger.error('❌ Error updating device configuration:', error)
      logger.error('Error details:', error instanceof Error ? error.message : 'Unknown error')
      toast('Error updating device configuration: ' + (error instanceof Error ? error.message : 'Unknown error'), 'error')
    } finally {
      setUpdatingDeviceConfig(null)
    }
  }

  // Saves one changed setting while keeping the device's other current settings
  const saveDeviceConfig = (
    device: DeviceSummary,
    patch: { isSoundEnabled?: boolean; isRandomLightEffect?: boolean; effectConfig?: Record<string, string>; soundId?: number; soundVolume?: string }
  ) => updateDeviceConfiguration(
    device.id,
    patch.isSoundEnabled ?? device.isSoundEnabled ?? false,
    patch.isRandomLightEffect ?? device.isRandomLightEffect ?? false,
    buildEffectConfig(patch.effectConfig ?? getEffectConfig(device), tipAmounts),
    patch.soundId ?? device.soundId ?? DEFAULT_SOUND_ID,
    patch.soundVolume ?? device.soundVolume ?? DEFAULT_SOUND_VOLUME
  )

  // The server re-keys each device's lights to the new amounts, position by position; show the same result here
  const remapDeviceLights = (oldAmounts: number[], newAmounts: number[]) =>
    setStats(prev => prev ? {
      ...prev,
      devices: prev.devices.map(d => {
        let config: Record<string, string> = {}
        try { if (d.effectConfiguration) config = JSON.parse(d.effectConfiguration) } catch { /* treated as never customised */ }
        return { ...d, effectConfiguration: JSON.stringify(remapEffectConfigByPosition(config, oldAmounts, newAmounts)) }
      })
    } : prev)

  const saveTipAmounts = async (amounts: number[]) => {
    setTipAmountsSaving(true)
    try {
      const response = await apiService.put('/api/profiles/me/tip-amounts', { amounts })
      if (response.data?.amounts) {
        remapDeviceLights(tipAmounts, response.data.amounts)
        setUserProfile((prev: any) => ({ ...prev, tipAmounts: response.data.amounts }))
      } else {
        toast('Failed to save tip amounts: ' + (response.error || 'Unknown error'), 'error')
      }
    } finally {
      setTipAmountsSaving(false)
    }
  }

  const resetTipAmounts = async () => {
    setTipAmountsSaving(true)
    try {
      const response = await apiService.delete('/api/profiles/me/tip-amounts')
      if (response.data?.amounts) {
        remapDeviceLights(tipAmounts, response.data.amounts)
        setUserProfile((prev: any) => ({ ...prev, tipAmounts: response.data.amounts }))
      } else {
        toast('Failed to reset tip amounts: ' + (response.error || 'Unknown error'), 'error')
      }
    } finally {
      setTipAmountsSaving(false)
    }
  }

  const getEffectConfig = (device: DeviceSummary): Record<string, string> => {
    try {
      return effectConfigForModel(device.effectConfiguration, tipAmounts, device.model)
    } catch (e) {
      logger.error('❌ Error parsing effect configuration:', e, 'Raw value:', device.effectConfiguration)
    }
    return defaultEffectConfigForModel(tipAmounts, device.model)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  if (loading) {
    return (
      <PageLoader label="Loading your portal…" />
    )
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="text-center">
          <p className="text-ink-500">Failed to load dashboard data</p>
          <button
            onClick={refreshDashboard}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const hasSongRequestEnabled = stats?.devices?.some(device => device.isAllowSongRequest) ?? false

  const terms = accountTerms(userProfile?.collectingFor)
  const displayName = userProfile?.stageName || `${userProfile?.firstName || ''} ${userProfile?.lastName || ''}`.trim() || terms.fallbackName

  // The permanent tip link: on Home, where it is easy to find, even before a device is added
  const tipLinkId = stats?.tipLinkUrl?.split('/').pop() ?? ''
  const tipLinkCard = stats && (stats.tipLinkUrl || stats.tipLinkReady === false) ? (
    <TipLinkCard
      url={stats.tipLinkUrl ?? null}
      onFinishSetup={() => void goToStripeSetup()}
      stripePending={payoutState === 'pending'}
      opening={openingStripe}
      hasDevice={stats.devices.length > 0}
      quietPrint={terms.performer}
      onShowGuide={!terms.performer ? () => handleNavSelect('introduce') : undefined}
      onDownload={() => setQrCardOpen(true)}
      onCopy={() => {
        void navigator.clipboard?.writeText(stats.tipLinkUrl ?? '').then(
          () => toast('Link copied', 'success'),
          () => toast('Could not copy the link', 'error')
        )
      }}
    />
  ) : undefined

  const navItems: PortalNavItem[] = [
    // Used every night, so on the phone's bar: Home, Tips, Live, Songs. Set-up screens (Devices) wait under More.
    { id: 'overview', label: 'Home', icon: 'home', pin: true },
    { id: 'tips', label: 'Tips', icon: 'coin', pin: true },
    // Live shows every tip as well as song requests, so everyone has it
    // A business takes tips only: no Live screen and no songs
    ...(!terms.performer ? [] : [{ id: 'monitor', label: 'Live', icon: 'mic', pin: true } as PortalNavItem, { id: 'songs', label: 'Songs', icon: 'music', pin: true } as PortalNavItem]),
    { id: 'devices', label: 'Devices', icon: 'device' },
    // Words to say about Tipwave: always under More on a phone (Home, then More, then this), in the sidebar on a desktop
    { id: 'introduce', label: terms.performer ? 'Introduce Tipwave' : 'Display QR code', icon: terms.performer ? 'bulb' : 'qr' } as PortalNavItem,
    ...(userProfile?.role === 'root_admin' ? [{ id: 'admin', label: 'Admin', icon: 'shield' } as PortalNavItem] : [])
  ]

  const handleNavSelect = (id: string) => {
    if (id === 'admin') {
      navigate('/admin')
      return
    }
    if (id === 'monitor') {
      setShowMonitorFullscreen(true)
      return
    }
    setShowAddDeviceForm(false)
    setActiveTab(id)
    // A bookmarkable address for this screen; leaving it clears the address again
    if (id === 'introduce') window.history.replaceState(null, '', '/dashboard?tab=introduce')
    else if (new URLSearchParams(window.location.search).get('tab') === 'introduce') window.history.replaceState(null, '', '/dashboard')
    window.scrollTo({ top: 0 })
  }

  const PAGE_TITLES: Record<string, { title: string; subtitle?: string }> = {
    devices: { title: 'Devices', subtitle: 'Your Tipwave devices, tip amounts and QR codes.' },
    tips: { title: 'Tips', subtitle: 'Every tip, before and after fees.' },
    songs: { title: 'Songs', subtitle: `What your ${terms.audience} ask for, and the songs they can pick from.` },
    monitor: { title: 'Live', subtitle: 'Tips and song requests as they come in.' },
    introduce: terms.performer
      ? { title: 'Introduce Tipwave', subtitle: 'A few words to help your audience tip, request songs, and join the moment.' }
      : { title: 'Display your Tipwave QR code', subtitle: 'Make it easy for customers to show their appreciation.' }
  }

  const deviceList = stats.devices ?? []
  const weekRows = (insights?.weeklyTips ?? []).slice(-8).map(w => {
    const d = new Date(w.weekStart)
    return { week: `${d.getMonth() + 1}/${d.getDate()}`, total: w.totalAmount }
  })
  const homeData: HomeData = {
    firstName: userProfile?.firstName || userProfile?.stageName || '',
    today: { amount: metrics ? metrics.todaysTips : stats.todayTipsReceived, count: metrics?.todaysTipsCount ?? stats.todayTipsCount },
    month: {
      amount: metrics ? metrics.thisMonthTips : stats.thisMonthTipsReceived,
      count: metrics?.thisMonthTipsCount ?? stats.thisMonthTipsCount,
      trendPercent: metrics?.trendPercentage ?? 0,
      trendDirection: metrics?.trendDirection ?? 'up'
    },
    pendingTips: metrics?.pendingTips ?? 0,
    failedTips: metrics?.failedTips ?? 0,
    failedTipsCount: metrics?.failedTipsCount ?? 0,
    scheduledPayouts: metrics?.stripeFuturePayouts ?? 0,
    inTransit: metrics?.stripeInTransit ?? 0,
    available: readyToPayOut(metrics),
    lifetime: metrics?.stripeLifetimeVolume ?? 0,
    balancesLoading: stripeMetricsLoading,
    devices: {
      total: deviceList.length,
      paused: deviceList.filter(d => d.isPaused).length
    },
    weeks: weekRows,
    weeksLoading: chartsLoading,
    nextSteps: [
      {
        id: 'device',
        icon: 'device',
        title: 'Add a Tipwave device (optional)',
        detail: 'Your tip link already takes tips. A device adds lights and sound.',
        done: stats.totalDevices > 0,
        actionLabel: 'Add device',
        onAction: handleAddDeviceClick
      },
      {
        id: 'payouts',
        icon: 'bank',
        title: payoutState === 'pending' ? 'Stripe verification pending' : 'Set up payouts',
        detail:
          payoutState === 'pending'
            ? 'Stripe is still waiting for a few details. Pick up where you left off.'
            : 'Verify your identity with Stripe so tips can reach your bank.',
        // With an account, the step stays open only while Stripe says it is pending (before that is known it counts as done, as it always did)
        done: userProfile?.stripeAccountId ? payoutState !== 'pending' : false,
        actionLabel: payoutState === 'pending' ? 'Continue with Stripe' : 'Set up payouts',
        onAction: () => void goToStripeSetup()
      },
      ...(hasSongRequestEnabled && terms.performer
        ? [
            {
              id: 'songs',
              icon: 'music' as const,
              title: 'Add songs to your catalog',
              detail: `${terms.tippers} can only request songs that are in your catalog.`,
              done: songCatalogCount > 0,
              actionLabel: 'Add songs',
              onAction: () => setActiveTab('songs')
            }
          ]
        : []),
      {
        id: 'photo',
        icon: 'user',
        title: 'Add a profile photo',
        detail: 'It appears at the top of your tipping page.',
        done: !!userProfile?.profilePhotoUrl,
        actionLabel: 'Add photo',
        onAction: () => navigate('/profile')
      }
    ]
  }

  return (
    <AccountTermsProvider collectingFor={userProfile?.collectingFor}>
    <div className="min-h-screen bg-surface text-ink-900">
      {/* KYC Result Alert */}
      {/* Removed KYC alert as per edit hint */}

      {/* Stripe Connect Alert */}
      {showStripeAlert && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md" style={{ top: '16px' }}>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 shadow-lg">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-green-800">
                  Stripe account verified
                </h3>
                <div className="mt-2 text-sm text-green-700">
                  <p>
                    Your Stripe Connect account is now enabled and ready to receive payments!
                    {stripeEnabledDevices.length > 0 && (
                      <span className="block mt-1">
                        Verified devices: {stripeEnabledDevices.join(', ')}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="ml-auto pl-3">
                <button
                  onClick={dismissStripeAlert}
                  className="inline-flex text-green-400 hover:text-green-600 focus:outline-none focus:text-green-600"
                >
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}



      <BestShowCelebration enabled={showsEnabled} session={terms.session} format={formatCurrency} />
      <PortalShell
        items={navItems}
        active={activeTab === 'addDevice' ? 'devices' : activeTab}
        onSelect={handleNavSelect}
        userName={displayName}
        userPhotoUrl={userProfile?.profilePhotoUrl || undefined}
        onOpenProfile={() => navigate('/profile')}
        onLogout={handleLogout}
        topNotice={
          <>
            <RefundNoticeBanner tab={activeTab} onView={() => setActiveTab('tips')} />
            <SessionBanner />
          </>
        }
      >
        <DemoBanner demoMode={demoMode} showDemo={showDemo} onToggle={handleShowDemoChange} />
        {activeTab !== 'overview' && activeTab !== 'addDevice' && (
          <div className="print:hidden">
          <PageHeader
            title={PAGE_TITLES[activeTab]?.title || ''}
            subtitle={PAGE_TITLES[activeTab]?.subtitle}
            actions={
              activeTab === 'tips' ? (
                <RefreshControl onRefresh={refreshPage} busy={refreshing} updatedAt={updatedAt} />
              ) : undefined
            }
          />
          </div>
        )}
        <div>
            {activeTab === 'overview' && <VenueInvites />}

            {activeTab === 'overview' && (
              <HomeTab
                data={homeData}
                formatCurrency={formatCurrency}
                onGoToDevices={() => (stats.totalDevices === 0 ? handleAddDeviceClick() : setActiveTab('devices'))}
                onGoToTips={() => setActiveTab('tips')}
                onGoToLive={terms.performer ? () => setShowMonitorFullscreen(true) : undefined}
                onGoToIntroduce={terms.performer ? () => handleNavSelect('introduce') : undefined}
                alertsSlot={<AlertsPrompt />}
                bestShowSlot={<BestShowBadge enabled={showsEnabled} session={terms.session} format={formatCurrency} />}
                tipLinkSlot={tipLinkCard}
                showSlot={
                  showsEnabled ? (
                    <ShowCard
                      refreshKey={updatedAt?.getTime() ?? 0}
                      onSeeShows={() => {
                        setTipsView('shows')
                        setActiveTab('tips')
                      }}
                    />
                  ) : undefined
                }
                regularsSlot={
                  <>
                    {terms.performer && <TopSongCard refreshKey={updatedAt?.getTime() ?? 0} onSeeInsights={() => setActiveTab('songs')} />}
                    <RepeatCard refreshKey={updatedAt?.getTime() ?? 0} hideWhenEmpty />
                  </>
                }
                requestsSlot={<RefundRequestsBanner refreshKey={updatedAt?.getTime() ?? 0} />}
                headerAction={<RefreshControl onRefresh={refreshPage} busy={refreshing} updatedAt={updatedAt} />}
                onWithdrawn={() => void refreshPage()}
              />
            )}

            {activeTab === 'devices' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button icon="plus" onClick={handleAddDeviceClick}>
                    Add device
                  </Button>
                  <Button variant="secondary" icon="wifi" onClick={() => window.open(getDeviceSetupUrl(), '_blank')}>
                    Set up Wi-Fi backup
                  </Button>
                  <Button variant="ghost" icon="refresh" onClick={refreshDashboard} aria-label="Refresh device status" title="Refresh device status" />
                </div>

                {stats.devices.length === 0 && (
                  <Card>
                    <EmptyState
                      icon="device"
                      title="No devices yet"
                      action={<Button onClick={handleAddDeviceClick}>Add your first device</Button>}
                    >
                      Add the Tipwave device you perform with. You will get a QR code for your audience.
                    </EmptyState>
                  </Card>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {stats.devices.map(device => {
                    const busyConfig = updatingDeviceConfig === device.id
                    return (
                      <Card key={device.id}>
                        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                          <div className="min-w-0 flex-1 basis-44">
                            <h3 className="break-words text-lg font-bold text-ink-900">{device.nickname || 'Unnamed device'}</h3>
                            {!device.isPaused && (
                              <p className="mt-0.5 text-xs text-ink-500">Connects by cellular on its own. A blinking light means it has no connection yet.</p>
                            )}
                          </div>
                          <div className="-mr-2 -mt-1 flex items-center gap-1">
                            {/* The app cannot see the device's connection (it only knows when the device's record was last changed), so it
                                does not say "online". The light on the device is the truth. */}
                            {device.isPaused ? <StatusChip kind="paused" /> : <StatusChip kind="info" label="Check the light" />}
                            <RowMenu
                              label={`More actions for ${device.nickname || 'this device'}`}
                              items={[
                                {
                                  key: 'copy',
                                  label: 'Copy device ID',
                                  onSelect: () => {
                                    void navigator.clipboard?.writeText(device.uuid).then(
                                      () => toast('Device ID copied', 'success'),
                                      () => toast('Could not copy the ID', 'error')
                                    )
                                  }
                                },
                                { key: 'flash', label: 'Test the light', onSelect: () => setFlashTarget({ id: device.id, name: device.nickname || 'your device' }) },
                                { key: 'remove', label: isDeletingDevice === device.id ? 'Removing…' : 'Remove device', tone: 'danger', disabled: isDeletingDevice === device.id, onSelect: () => handleSoftDeleteDevice(device) }
                              ]}
                            />
                          </div>
                        </div>

                        <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-surface p-3 text-center">
                          <div>
                            <dt className="text-xs text-ink-500">Tips</dt>
                            <dd className="text-base font-bold text-ink-900">{device.totalTipsCount}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink-500">Earned</dt>
                            <dd className="text-base font-bold text-ink-900">{formatCurrency(device.totalTipsReceived)}</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-ink-500">Last tip</dt>
                            <dd className="text-sm font-semibold text-ink-900">
                              {device.totalTipsCount > 0 ? formatDate(device.lastTipReceived) : 'No tips yet'}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-4 flex flex-wrap gap-2">
                          {stats.devices.length > 1 &&
                            (device.isPrimary ? (
                              <StatusChip kind="active" label="Opens from your tip link" />
                            ) : (
                              <Button variant="secondary" loading={settingPrimary === device.id} onClick={() => makePrimary(device.id)}>
                                Use for my tip link
                              </Button>
                            ))}
                          <Button
                            variant="secondary"
                            icon={device.isPaused ? 'play' : 'pause'}
                            loading={pausingDeviceId === device.id}
                            onClick={() => toggleDevicePause(device.id)}
                            title={
                              device.isPaused
                                ? 'Turn the light and sound back on'
                                : 'Stops light and sound. Tips still go through.'
                            }
                          >
                            {device.isPaused ? 'Resume' : 'Pause'}
                          </Button>
                        </div>

                        {terms.performer && (
                        <div className="mt-4 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                          <div>
                            <div className="text-sm font-semibold text-ink-900">Song requests</div>
                            <div className="text-xs text-ink-500">Let people pick a song when they tip. Applies to this device.</div>
                          </div>
                          <Switch
                            checked={device.isAllowSongRequest}
                            disabled={updatingSongRequest === device.id}
                            label="Song requests"
                            onChange={() => toggleSongRequestSetting(device)}
                          />
                        </div>
                        )}
                        {terms.performer && device.isAllowSongRequest && (
                          <DeviceSongPromptSwitch
                            deviceId={device.id}
                            checked={!!device.askForSongFirst}
                            onSaved={value =>
                              setStats(prev => (prev ? { ...prev, devices: prev.devices.map(d => (d.id === device.id ? { ...d, askForSongFirst: value } : d)) } : prev))
                            }
                          />
                        )}

                        <button
                          onClick={() => setExpandedDeviceConfig(expandedDeviceConfig === device.id ? null : device.id)}
                          aria-expanded={expandedDeviceConfig === device.id}
                          className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-4 text-left"
                        >
                          <span>
                            <span className="block text-sm font-semibold text-ink-900">Advanced</span>
                            <span className="block text-xs text-ink-500">Sound and effects: tone, volume and random light, for this device only. The light for each button is under Your six tip buttons.</span>
                          </span>
                          <DisclosureChevron open={expandedDeviceConfig === device.id} />
                        </button>

                        {expandedDeviceConfig === device.id && (
                          <div className="mt-3 space-y-4 rounded-xl bg-surface p-4">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-ink-700">Sound</span>
                              <Switch
                                checked={device.isSoundEnabled ?? false}
                                disabled={busyConfig}
                                label="Sound"
                                onChange={() => saveDeviceConfig(device, { isSoundEnabled: !(device.isSoundEnabled ?? false) })}
                              />
                            </div>
                            {/* A Prototype 1 has one fixed sound, so there is no tone or volume to choose */}
                            {hasSoundChoice(device.model) && (
                              <>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-sm font-medium text-ink-700">Tone</span>
                              <select
                                value={device.soundId ?? DEFAULT_SOUND_ID}
                                onChange={e => saveDeviceConfig(device, { soundId: Number(e.target.value) })}
                                disabled={busyConfig || !(device.isSoundEnabled ?? false)}
                                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-100 disabled:text-ink-400"
                              >
                                {SOUND_OPTIONS.map(option => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-sm font-medium text-ink-700">Volume</span>
                              <select
                                value={device.soundVolume ?? DEFAULT_SOUND_VOLUME}
                                onChange={e => saveDeviceConfig(device, { soundVolume: e.target.value })}
                                disabled={busyConfig || !(device.isSoundEnabled ?? false)}
                                className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-100 disabled:text-ink-400"
                              >
                                {VOLUME_OPTIONS.map(option => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                              </>
                            )}
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-ink-700">Random light effect</span>
                              <Switch
                                checked={device.isRandomLightEffect ?? false}
                                disabled={busyConfig}
                                label="Random light effect"
                                onChange={() => saveDeviceConfig(device, { isRandomLightEffect: !(device.isRandomLightEffect ?? false) })}
                              />
                            </div>
                            {busyConfig && <div className="text-center text-xs text-brand-700">Saving…</div>}
                          </div>
                        )}

                      </Card>
                    )
                  })}
                </div>

                {/* The tip page's six buttons: the amounts (shared by every device) and the light each one fires (per device) */}
                <TipButtonsCard
                  amounts={tipAmounts}
                  devices={(stats?.devices ?? []).map(d => ({ id: d.id, nickname: d.nickname, model: d.model }))}
                  lightFor={(deviceId, amount) => {
                    const device = stats?.devices.find(d => d.id === deviceId)
                    return device ? effectForAmount(getEffectConfig(device), amount) : 'effect1'
                  }}
                  onLightChange={(deviceId, amount, effect) => {
                    const device = stats?.devices.find(d => d.id === deviceId)
                    if (device) saveDeviceConfig(device, { effectConfig: { ...getEffectConfig(device), [amount.toString()]: effect } })
                  }}
                  busyDeviceId={updatingDeviceConfig}
                  savingAmounts={tipAmountsSaving}
                  onSaveAmounts={saveTipAmounts}
                  onResetAmounts={resetTipAmounts}
                />

                <VenueInvites />
                <VenueSection performerId={userProfile?.id} stageName={userProfile?.stageName || userProfile?.firstName} />

                {/* Tip alerts: the full settings live here; Home only offers to turn them on */}
                {userProfile?.id && <AlertsCard />}
                <details className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink-700">
                  <summary className="cursor-pointer list-none font-semibold text-ink-900">Using a tablet for Live?</summary>
                  <p className="mt-2 text-ink-500">
                    Live can open in its own window, to keep it beside your charts or sheet music: open /monitor, bookmark it, or add it to your home screen.
                  </p>
                  <p className="mt-2 text-ink-500">
                    To see both at once on an iPad, swipe up from the bottom for the dock, then drag Safari next to your music app.
                  </p>
                </details>

                {/* Removed devices */}
                <div>
                  <button
                    onClick={toggleDeletedDevices}
                    aria-expanded={showDeletedDevices}
                    className="flex items-center gap-2 text-sm font-semibold text-ink-500 hover:text-ink-700"
                  >
                    <DisclosureChevron open={showDeletedDevices} />
                    {showDeletedDevices ? 'Hide' : 'Show'} removed devices
                  </button>

                  {showDeletedDevices && (
                    <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {deletedDevices.length === 0 ? (
                        <p className="text-sm text-ink-500">No removed devices.</p>
                      ) : (
                        deletedDevices.map(device => (
                          <Card key={device.id}>
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="truncate font-bold text-ink-900">{device.nickname || 'Unnamed device'}</div>
                                <div className="truncate text-xs text-ink-400">ID {device.uuid}</div>
                                {device.deletedAt && (
                                  <div className="mt-1 text-xs text-ink-500">Removed {formatDate(device.deletedAt)}</div>
                                )}
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                icon="refresh"
                                loading={isRestoringDevice === device.id}
                                onClick={() => handleRestoreDevice(device.id)}
                              >
                                Restore
                              </Button>
                            </div>
                          </Card>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'tips' && showsEnabled && (
              <Tabs
                className="mb-4"
                active={tipsView}
                onChange={id => setTipsView(id as 'tips' | 'shows')}
                items={[{ id: 'shows', label: terms.Sessions }, { id: 'tips', label: 'All tips' }]}
              />
            )}

            {activeTab === 'tips' && showsEnabled && tipsView === 'shows' && <ShowsList refreshKey={updatedAt?.getTime() ?? 0} />}

            {activeTab === 'tips' && userProfile?.id && !(showsEnabled && tipsView === 'shows') && (
              <TipsTab
                profileId={userProfile.id}
                devices={(stats?.devices ?? []).map(d => ({ id: d.id, uuid: d.uuid, nickname: d.nickname }))}
                refreshKey={`${updatedAt?.getTime() ?? 0}-${showDemo}`}
                onGoToDevices={() => setActiveTab('devices')}
              />
            )}

            {activeTab === 'tips' && !(showsEnabled && tipsView === 'shows') && (
              <div className="mt-5">
                <TipsTimeline points={tipTimelinePoints} loading={chartsLoading} totalTips={tipTimelineTotal} />
              </div>
            )}

            {activeTab === 'addDevice' && (
              <div className="max-w-2xl space-y-5">
                {!showStripeSetup ? (
                  <Card
                    title="Add a device"
                    subtitle="Enter the serial number printed on your Tipwave device."
                  >
                    <form onSubmit={(e) => { e.preventDefault(); handleAddDeviceSubmit(); }} className="space-y-5">
                      <div>
                        <label htmlFor="serialNumber" className="mb-1.5 block text-sm font-semibold text-ink-700">
                          Serial number
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            id="serialNumber"
                            value={addDeviceForm.serialNumber}
                            onChange={(e) => handleAddDeviceInputChange('serialNumber', e.target.value)}
                            onBlur={async () => {
                              if (addDeviceForm.serialNumber.trim()) {
                                await validateAddDeviceDetectedDevice()
                              }
                            }}
                            autoCapitalize="characters"
                            autoCorrect="off"
                            spellCheck={false}
                            className={`${INPUT} pr-11 uppercase placeholder:normal-case ${addDeviceErrors.serialNumber ? 'border-red-400' : 'border-slate-300'}`}
                            placeholder="TPY-5C07-K73"
                          />
                          <div className="absolute inset-y-0 right-3 flex items-center">
                            {isValidatingAddDevice && (
                              <TipwavePulse size="sm" label="Checking the serial number…" />
                            )}
                            {!isValidatingAddDevice && addDeviceValidationComplete && !addDeviceErrors.serialNumber && addDeviceForm.serialNumber.trim() && (
                              <BrandIcon name="check-circle" size={22} color="#15803D" />
                            )}
                          </div>
                        </div>
                        {addDeviceErrors.serialNumber ? (
                          <p className="mt-1.5 text-sm text-red-600">{addDeviceErrors.serialNumber}</p>
                        ) : addDeviceValidationComplete && addDeviceForm.serialNumber.trim() ? (
                          <p className="mt-1.5 text-sm text-green-700">Device found</p>
                        ) : (
                          <p className="mt-1.5 text-sm text-ink-500">It looks like TPY-5C07-K73 and is on the back of the device.</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="nickname" className="mb-1.5 block text-sm font-semibold text-ink-700">
                          Nickname
                        </label>
                        <input
                          type="text"
                          id="nickname"
                          value={addDeviceForm.nickname}
                          onChange={(e) => handleAddDeviceInputChange('nickname', e.target.value)}
                          className={`${INPUT} ${addDeviceErrors.nickname ? 'border-red-400' : 'border-slate-300'}`}
                          placeholder="Main stage"
                        />
                        {addDeviceErrors.nickname ? (
                          <p className="mt-1.5 text-sm text-red-600">{addDeviceErrors.nickname}</p>
                        ) : (
                          <p className="mt-1.5 text-sm text-ink-500">Helps you tell devices apart, like Main stage or Bar counter.</p>
                        )}
                      </div>

                      {terms.performer && (
                      <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4">
                        <div className="flex items-center gap-3">
                          <IconTile name="music" size={40} />
                          <div>
                            <div className="font-semibold text-ink-900">Let people request songs</div>
                            <div className="text-sm text-ink-500">{terms.tippers} can pick a song when they tip. You can change this any time.</div>
                          </div>
                        </div>
                        <Switch
                          checked={addDeviceForm.isAllowSongRequest === true}
                          label="Let people request songs"
                          onChange={() => setAddDeviceForm(prev => ({ ...prev, isAllowSongRequest: !prev.isAllowSongRequest }))}
                        />
                      </div>
                      )}

                      {addDeviceErrors.submit && (
                        <Banner tone="error" title="We could not add the device">
                          {addDeviceErrors.submit}
                        </Banner>
                      )}

                      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                        <Button variant="secondary" size="lg" onClick={handleBackToDashboard}>
                          Cancel
                        </Button>
                        <Button type="submit" size="lg" loading={isAddingDevice}>
                          Add device
                        </Button>
                      </div>
                    </form>
                  </Card>
                ) : (
                  <Banner
                    tone="warning"
                    title="Set up payouts first"
                    action={
                      <div className="flex flex-wrap gap-3">
                        <Button onClick={handleStripeConnect} loading={isAddingDevice}>
                          Complete Stripe setup
                        </Button>
                        <Button variant="secondary" onClick={handleBackToDashboard}>
                          Back to Home
                        </Button>
                      </div>
                    }
                  >
                    Before you add another device, finish your Stripe account setup and identity verification.
                    {addDeviceErrors.submit && <span className="mt-2 block font-semibold text-red-700">{addDeviceErrors.submit}</span>}
                  </Banner>
                )}
              </div>
            )}

            {activeTab === 'introduce' && terms.performer && <IntroduceTipwave hasDevice={stats.totalDevices > 0} />}
            {activeTab === 'introduce' && !terms.performer && (
              <DisplayQrCode
                kind={terms.kind === 'team' ? 'team' : 'service'}
                name={displayName}
                tipLinkId={tipLinkId}
                tipLinkUrl={stats.tipLinkUrl ?? null}
                hasDevice={stats.devices.length > 0}
                onOpenCard={() => setQrCardOpen(true)}
                onFinishSetup={() => void goToStripeSetup()}
              />
            )}

            {activeTab === 'songs' && terms.performer && (
              <div id="songs-section" className="space-y-6">
                <GuestSongsSwitch />
                <SongsSection refreshKey={updatedAt?.getTime() ?? 0}>
                  <SongManagement profileId={userProfile?.id} />
                </SongsSection>
              </div>
            )}

        </div>
      </PortalShell>

      {/* Remove device confirmation */}
      <FlashDeviceDialog target={flashTarget} onClose={() => setFlashTarget(null)} />

      <Modal
        open={showDeleteModal && !!deviceToDelete}
        onClose={cancelDeleteDevice}
        title="Remove this device?"
        footer={
          <>
            <Button variant="secondary" onClick={cancelDeleteDevice}>
              Keep device
            </Button>
            <Button variant="danger" icon="trash" onClick={confirmDeleteDevice}>
              Remove device
            </Button>
          </>
        }
      >
        <p className="text-ink-700">
          <strong>{deviceToDelete?.nickname || deviceToDelete?.uuid}</strong> will stop taking tips. You can restore it later from Devices, under removed devices.
        </p>
      </Modal>

      {tipLinkId && (
        <QrCardDialog
          open={qrCardOpen}
          onClose={() => setQrCardOpen(false)}
          title="Your tip link QR card"
          deviceId={tipLinkId}
          name={displayName}
          fileLabel="tip-link"
          audience={terms.kind}
          note="This code never changes, even if you change devices, so you can print it once."
        />
      )}

      {/* Full-Screen Song Request Monitor */}
      <SongRequestMonitor
        profileId={userProfile?.id || ''}
        isVisible={showMonitorFullscreen}
        onClose={() => setShowMonitorFullscreen(false)}
        devices={(stats?.devices ?? []).filter(d => d.isAllowSongRequest)}
        pausingDeviceId={pausingDeviceId}
        onTogglePause={toggleDevicePause}
      />
    </div>
    </AccountTermsProvider>
  )
}

export default Dashboard 
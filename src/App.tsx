import { Suspense, lazy } from 'react'
import { PortraitGuard } from './components/tip/PortraitGuard'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import ProtectedRoute from './components/ProtectedRoute'
import { PageLoader } from './components/ui/PageLoader'

const Login = lazy(() => import('./pages/Login'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminWatchLivePage = lazy(() => import('./pages/AdminWatchLivePage'))
const Profile = lazy(() => import('./pages/Profile'))
const VenueDashboard = lazy(() => import('./pages/VenueDashboard'))
const DeviceRegistration = lazy(() => import('./pages/DeviceRegistration'))
const ManageDevices = lazy(() => import('./pages/ManageDevices'))
const TippingInterface = lazy(() => import('./pages/TippingInterface'))
const StripeReturn = lazy(() => import('./pages/StripeReturn'))
const KYCReturn = lazy(() => import('./pages/KYCReturn'))
const StripeStatus = lazy(() => import('./pages/StripeStatus'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const MonitorPage = lazy(() => import('./pages/MonitorPage'))
const DeviceWifiSetup = lazy(() => import('./pages/DeviceWifiSetup'))
const NotFound = lazy(() => import('./pages/NotFound'))
// Development only: the production build replaces this with null and leaves the page out
const LoaderPreview = import.meta.env.DEV ? lazy(() => import('./pages/dev/LoaderPreview')) : null

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Suspense fallback={<PageLoader themed={false} />}>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/introduce" element={<ProtectedRoute><Navigate to="/dashboard?tab=introduce" replace /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute requiredRole="root_admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/monitor" element={<ProtectedRoute><MonitorPage /></ProtectedRoute>} />
          <Route path="/venue" element={<ProtectedRoute><VenueDashboard /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/add-device" element={<ProtectedRoute><DeviceRegistration /></ProtectedRoute>} />
          <Route path="/manage-devices" element={<ProtectedRoute><ManageDevices /></ProtectedRoute>} />
          <Route path="/tip/:deviceId" element={<><PortraitGuard /><TippingInterface /></>} />
          {/* An admin's test of a performer's tip page (lights and sound only). Needs an admin sign-in; reached from Admin → Insights. */}
          {/* An admin watching a performer's Live screen, view only. Needs an admin sign-in; reached from Admin → Insights. */}
          <Route path="/admin/watch-live/:profileId" element={<ProtectedRoute requiredRole="root_admin"><AdminWatchLivePage /></ProtectedRoute>} />
          <Route path="/admin/test-tip/:deviceId" element={<ProtectedRoute requiredRole="root_admin"><PortraitGuard /><TippingInterface testMode /></ProtectedRoute>} />
          <Route path="/device-setup" element={<DeviceWifiSetup />} />
          <Route path="/stripe-return" element={<StripeReturn />} />
          <Route path="/kyc-return" element={<KYCReturn />} />
          <Route path="/stripe-status" element={<StripeStatus />} />
          {LoaderPreview && <Route path="/dev/loader" element={<LoaderPreview />} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Toaster
        position="top-center"
        theme="dark"
        toastOptions={{
          style: { background: '#1B2530', color: '#FFFFFF', border: 'none', borderRadius: 16, fontWeight: 600, boxShadow: '0 12px 32px rgba(15,23,42,0.25)' }
        }}
      />
    </div>
  )
}

export default App 
import React, { useState, useEffect, Suspense } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import HelpBot from './components/HelpBot'
import Loader from './components/Loader'

const LandingPage = React.lazy(() => import('./pages/LandingPage'))
const LoginPage = React.lazy(() => import('./pages/LoginPage'))
const FormPage = React.lazy(() => import('./pages/FormPage'))
const PreferencesPage = React.lazy(() => import('./pages/PreferencesPage'))
const ResultPage = React.lazy(() => import('./pages/ResultPage'))
const ProfilePage = React.lazy(() => import('./pages/ProfilePage'))
const SharePage = React.lazy(() => import('./pages/SharePage'))
const DirectoryPage = React.lazy(() => import('./pages/DirectoryPage'))
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage'))
const AdminLoginPage = React.lazy(() => import('./pages/AdminLoginPage'))
const AdminDashboardPage = React.lazy(() => import('./pages/AdminDashboardPage'))
const ResetPasswordPage = React.lazy(() => import('./pages/ResetPasswordPage'))
const AccessDeniedPrankPage = React.lazy(() => import('./pages/AccessDeniedPrankPage'))

function ConditionalHelpBot() {
  const { pathname } = useLocation()
  if (pathname !== '/') return null
  return <HelpBot />
}

function SmartRouteRedirector({ children }) {
  const { pathname } = useLocation()
  const cleanPath = pathname.replace(/\/+/g, '/').trim()
  const lowerPath = cleanPath.toLowerCase()

  if (['/home', '/index', '/dashboard-home'].includes(lowerPath)) {
    return <Navigate to="/" replace />
  }
  if (lowerPath === '/questions') {
    return <Navigate to="/form" replace />
  }
  if (lowerPath === '/results') {
    return <Navigate to="/result" replace />
  }
  if (lowerPath === '/recommendations') {
    return <Navigate to="/preferences" replace />
  }

  const knownPaths = ['/result', '/profile', '/login', '/form', '/preferences', '/share']
  if (cleanPath !== '/' && cleanPath !== lowerPath && knownPaths.includes(lowerPath)) {
    return <Navigate to={lowerPath} replace />
  }

  return children
}

function FormRoute({ children }) {
  const { pathReport } = useAuth()
  const isStarted = sessionStorage.getItem('skope_assessment_started') === 'true' ||
                    sessionStorage.getItem('skope_chatHistory') ||
                    sessionStorage.getItem('skope_retake_active') === 'true'

  const isRetake = sessionStorage.getItem('skope_retake_active') === 'true'
  if (pathReport && !isRetake) {
    return <Navigate to="/result" replace />
  }

  if (!isStarted) {
    return <Navigate to="/" replace />
  }
  return children
}

function PreferencesRoute({ children }) {
  const phase1 = sessionStorage.getItem('skope_phase1')
  if (!phase1) {
    return <Navigate to="/form" replace />
  }
  return children
}

function ResultRoute({ children }) {
  const storedReport = sessionStorage.getItem('pathreport')
  if (!storedReport) {
    return <Navigate to="/form" replace />
  }
  return children
}

const RouteSpinner = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#0b0d10] text-[#f8fafc]">
    <div className="text-center">
      <div className="w-9 h-9 border-2 border-white/15 border-t-[#f97316] rounded-full animate-spin mx-auto mb-3" />
      <p className="font-mono text-[11px] text-[#cbd5e1] uppercase tracking-wider">Loading Skope...</p>
    </div>
  </div>
)

function AdminRoute({ children }) {
  const location = useLocation()
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    let active = true
    const token = sessionStorage.getItem('skope_admin_token')
    if (!token) {
      setStatus('denied')
      return () => { active = false }
    }

    fetch('/api/admin/verify', {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (!active) return
        if (res.ok) {
          setStatus('allowed')
        } else {
          sessionStorage.removeItem('skope_admin_token')
          sessionStorage.removeItem('skope_admin_user')
          setStatus('denied')
        }
      })
      .catch(() => {
        if (!active) return
        setStatus('denied')
      })

    return () => { active = false }
  }, [location.pathname])

  if (status === 'checking') {
    return <RouteSpinner />
  }

  if (status === 'denied') {
    return <AccessDeniedPrankPage attemptedPath={location.pathname} />
  }

  return children
}

export default function App() {
  const [loaderDone, setLoaderDone] = useState(
    () => sessionStorage.getItem('skope_loaded') === '1'
  )

  const handleLoaderComplete = () => {
    sessionStorage.setItem('skope_loaded', '1')
    setLoaderDone(true)
  }

  return (
    <>
      {!loaderDone && <Loader onComplete={handleLoaderComplete} />}

      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<RouteSpinner />}>
            <SmartRouteRedirector>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/share" element={<SharePage />} />
                <Route path="/directory" element={<DirectoryPage />} />
                <Route path="/colleges" element={<DirectoryPage />} />
                <Route path="/courses" element={<DirectoryPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route path="/form" element={<ProtectedRoute><FormRoute><FormPage /></FormRoute></ProtectedRoute>} />
                <Route path="/preferences" element={<ProtectedRoute><PreferencesRoute><PreferencesPage /></PreferencesRoute></ProtectedRoute>} />
                <Route path="/result" element={<ProtectedRoute><ResultRoute><ResultPage /></ResultRoute></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

                {/* Guarded Admin & Direct-URL Bait Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
                <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
                <Route path="/admin/*" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
                <Route path="/dashboard" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
                <Route path="/dashboard/*" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </SmartRouteRedirector>
          </Suspense>

          <ConditionalHelpBot />
        </AuthProvider>
      </BrowserRouter>
    </>
  )
}

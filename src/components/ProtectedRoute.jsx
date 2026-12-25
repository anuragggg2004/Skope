import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#111214] text-[#f8f8f6]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-white/15 border-t-[#d97706] rounded-full animate-spin mx-auto mb-3" />
          <p className="font-mono text-[11px] text-[#b4b7bf] uppercase tracking-wider">
            Verifying session...
          </p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

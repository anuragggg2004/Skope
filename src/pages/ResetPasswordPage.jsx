import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

const inputCls =
  'w-full bg-[#191b1f] border border-white/15 rounded-xl px-4 py-3 text-white text-[14px] outline-none focus:border-[#d97706] transition-colors placeholder:text-[#71717a]'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [status, setStatus] = useState('verifying')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return
    }
    fetch(`/api/auth/verify-reset-token/${token}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.valid) {
          setEmail(data.email || '')
          setStatus('valid')
        } else {
          setStatus('invalid')
        }
      })
      .catch(() => setStatus('invalid'))
  }, [token])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (password !== confirmPw) {
      setError('Passwords do not match.')
      return
    }

    setError('')
    setLoading(true)
    try {
      const res = await fetch(`/api/auth/reset-password/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Reset failed.')
      setStatus('success')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#111214] text-[#f8f8f6] font-jakarta">
      <div className="w-full max-w-[400px]">
        <Link to="/" className="inline-block text-[16px] font-semibold text-white no-underline mb-8">
          ← Skope
        </Link>

        {status === 'verifying' && (
          <div className="py-12 text-center">
            <div className="w-8 h-8 border-2 border-white/15 border-t-[#d97706] rounded-full animate-spin mx-auto mb-3" />
            <p className="text-[13px] text-[#b4b7bf]">Verifying reset link...</p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="rounded-2xl bg-[#191b1f] border border-white/10 p-7">
            <h1 className="font-editorial text-[32px] leading-tight text-white mb-2 font-normal">
              Link expired or invalid
            </h1>
            <p className="text-[13.5px] text-[#b4b7bf] mb-6 leading-relaxed">
              This reset link has already been used or expired. Reset links stay valid for 1 hour.
            </p>
            <button type="button" onClick={() => navigate('/login')} className="w-full min-h-[44px] btn-pill-light">
              Request a new link
            </button>
          </div>
        )}

        {status === 'success' && (
          <div className="rounded-2xl bg-[#191b1f] border border-white/10 p-7">
            <h1 className="font-editorial text-[32px] leading-tight text-white mb-2 font-normal">
              Password updated
            </h1>
            <p className="text-[13.5px] text-[#b4b7bf] mb-6">
              Your password has been reset. You can now sign in.
            </p>
            <button type="button" onClick={() => navigate('/login')} className="w-full min-h-[44px] btn-pill-light">
              Go to Sign In
            </button>
          </div>
        )}

        {status === 'valid' && (
          <div>
            <h1 className="font-editorial text-[36px] leading-tight text-white mb-1 font-normal">
              Set new password
            </h1>
            {email && <p className="text-[13px] text-[#b4b7bf] mb-6">For {email}</p>}

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="rounded-xl p-3 bg-red-500/10 border border-red-500/30 text-[13px] text-[#f87171]">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="new-password" className="block text-[12.5px] font-medium text-[#b4b7bf] mb-1.5">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    className={`${inputCls} pr-16`}
                    type={showPw ? 'text' : 'password'}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#b4b7bf] hover:text-white bg-transparent border-none px-1.5 py-1"
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-password" className="block text-[12.5px] font-medium text-[#b4b7bf] mb-1.5">
                  Confirm password
                </label>
                <input
                  id="confirm-password"
                  className={inputCls}
                  type={showPw ? 'text' : 'password'}
                  placeholder="Repeat your password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>

              <button
                type="submit"
                id="reset-submit-btn"
                disabled={loading}
                className="w-full min-h-[46px] btn-pill-light font-semibold"
              >
                {loading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const HIGHLIGHTS = [
  {
    label: 'Deterministic Eligibility',
    detail: 'Board percentages and entrance percentiles are checked against real IIT, NIT, BITS, and CUET thresholds before classifying colleges.'
  },
  {
    label: '247 Indian Colleges Indexed',
    detail: 'Includes tuition, hostel reality, admission paths, and hidden-gem institutions outside coaching hype.'
  },
  {
    label: 'Zero Sponsored Listings',
    detail: 'No university advertising or paid placements. Every trade-off and caution is surfaced directly.'
  }
]

const inputCls =
  'w-full bg-[#191b1f] border border-white/15 rounded-xl px-4 py-3 text-white text-[14px] outline-none focus:border-[#d97706] transition-colors placeholder:text-[#71717a]'

export default function LoginPage() {
  const navigate = useNavigate()
  const { user, loading, pathReport, loginWithEmail, signupWithEmail, loginAsGuest, resetPassword } = useAuth()

  const [viewMode, setViewMode] = useState('login')
  const [isSignup, setIsSignup] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [forgotEmail, setForgotEmail] = useState('')
  const [showPw, setShowPw] = useState(false)

  const [guestLoading, setGuestLoading] = useState(false)
  const [formLoading, setFormLoading] = useState(false)
  const [forgotLoading, setForgotLoading] = useState(false)
  const [forgotSuccess, setForgotSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!loading && user) {
      if (!pathReport) {
        sessionStorage.setItem('skope_assessment_started', 'true')
      }
      navigate(pathReport ? '/result' : '/form', { replace: true })
    }
  }, [user, loading, pathReport, navigate])

  const handleGuestLogin = async () => {
    setError('')
    setGuestLoading(true)
    try {
      await loginAsGuest()
      sessionStorage.setItem('skope_assessment_started', 'true')
      navigate('/form')
    } catch (err) {
      setError(`Guest login failed: ${err.message}`)
    } finally {
      setGuestLoading(false)
    }
  }

  const handleEmailSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all required fields.')
      return
    }
    if (isSignup && name.trim().length < 2) {
      setError('Please enter your name.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setError('')
    setFormLoading(true)
    try {
      if (isSignup) {
        await signupWithEmail(email, password, name)
      } else {
        await loginWithEmail(email, password)
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.')
    } finally {
      setFormLoading(false)
    }
  }

  const handleForgotSubmit = async (e) => {
    e.preventDefault()
    if (!forgotEmail.trim()) {
      setError('Please enter your email.')
      return
    }
    setError('')
    setForgotLoading(true)
    try {
      await resetPassword(forgotEmail)
      setForgotSuccess(true)
    } catch (err) {
      setError(err.message || 'Failed to send reset email. Try again.')
    } finally {
      setForgotLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#111214] text-[#f8f8f6]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-white/15 border-t-[#d97706] rounded-full animate-spin mx-auto mb-3" />
          <p className="font-mono text-[11px] text-[#b4b7bf] uppercase tracking-wider">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#111214] text-[#f8f8f6] font-jakarta">
      {/* Left Editorial Context Panel */}
      <aside className="hidden lg:flex flex-col justify-between w-[44%] p-12 border-r border-white/10 bg-[#15171b]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-white no-underline mb-10">
            <svg width="20" height="20" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="11" fill="#f59e0b" />
              <circle cx="50" cy="50" r="28" fill="none" stroke="#f8f8f6" strokeWidth="8" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="#f8f8f6" strokeWidth="6" strokeOpacity="0.45" />
            </svg>
            <span className="font-semibold text-[16px]">Skope</span>
          </Link>

          <h2 className="font-editorial text-[48px] leading-[1.02] text-white mb-4 font-normal">
            Clarity before you commit four years.
          </h2>
          <p className="text-[15px] text-[#b4b7bf] leading-relaxed max-w-[380px]">
            Sign in to save your PathReport across devices, or start immediately in Guest Mode.
          </p>
        </div>

        <div className="space-y-4">
          {HIGHLIGHTS.map((item) => (
            <div key={item.label} className="rounded-xl bg-[#191b1f] border border-white/10 p-4">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#f59e0b] mb-1">
                {item.label}
              </div>
              <p className="text-[13px] text-[#b4b7bf] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main id="main-content" className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[410px]">
          <div className="lg:hidden mb-8">
            <Link to="/" className="inline-flex items-center gap-2 text-white no-underline">
              <span className="font-semibold text-[16px]">← Back to Skope</span>
            </Link>
          </div>

          {viewMode === 'forgot' ? (
            <div>
              <button
                type="button"
                onClick={() => { setViewMode('login'); setError(''); setForgotSuccess(false) }}
                className="text-[13px] text-[#b4b7bf] hover:text-white mb-6 bg-transparent border-none p-0"
              >
                ← Back to sign in
              </button>
              <h1 className="font-editorial text-[36px] leading-tight text-white mb-2 font-normal">
                Reset your password
              </h1>
              <p className="text-[13.5px] text-[#b4b7bf] mb-6">
                Enter your email and we will send a password reset link.
              </p>

              {forgotSuccess ? (
                <div className="rounded-xl p-4 bg-emerald-500/10 border border-emerald-500/30 text-[13.5px] text-emerald-300">
                  Reset email sent. Check your inbox and spam folder.
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  {error && (
                    <div role="alert" className="rounded-xl p-3 bg-red-500/10 border border-red-500/30 text-[13px] text-[#f87171]">
                      {error}
                    </div>
                  )}
                  <div>
                    <label htmlFor="forgot-email" className="block text-[12.5px] font-medium text-[#b4b7bf] mb-1.5">
                      Email address
                    </label>
                    <input
                      id="forgot-email"
                      className={inputCls}
                      type="email"
                      placeholder="you@example.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full min-h-[46px] btn-pill-light font-semibold"
                  >
                    {forgotLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div>
              <h1 className="font-editorial text-[40px] leading-none text-white mb-2 font-normal">
                {isSignup ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="text-[14px] text-[#b4b7bf] mb-7">
                {isSignup
                  ? 'Save your PathReport and retake diagnostics anytime.'
                  : 'Sign in to view your PathReport or start a new assessment.'}
              </p>

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {error && (
                  <div role="alert" className="rounded-xl p-3 bg-red-500/10 border border-red-500/30 text-[13px] text-[#f87171]">
                    {error}
                  </div>
                )}

                {isSignup && (
                  <div>
                    <label htmlFor="signup-name" className="block text-[12.5px] font-medium text-[#b4b7bf] mb-1.5">
                      Full name
                    </label>
                    <input
                      id="signup-name"
                      className={inputCls}
                      type="text"
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="email" className="block text-[12.5px] font-medium text-[#b4b7bf] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="email"
                    className={inputCls}
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="password" className="block text-[12.5px] font-medium text-[#b4b7bf]">
                      Password
                    </label>
                    {!isSignup && (
                      <button
                        type="button"
                        onClick={() => { setViewMode('forgot'); setError('') }}
                        className="text-[12px] text-[#f59e0b] hover:underline bg-transparent border-none p-0"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="password"
                      className={`${inputCls} pr-16`}
                      type={showPw ? 'text' : 'password'}
                      placeholder={isSignup ? 'At least 6 characters' : 'Enter your password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={isSignup ? 'new-password' : 'current-password'}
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

                <button
                  type="submit"
                  id="submit-btn"
                  disabled={formLoading}
                  className="w-full min-h-[46px] btn-pill-light font-semibold"
                >
                  {formLoading ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
                </button>
              </form>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/10" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="px-3 bg-[#111214] font-mono text-[#71717a] uppercase">or</span>
                </div>
              </div>

              <button
                id="guest-btn"
                type="button"
                onClick={handleGuestLogin}
                disabled={guestLoading}
                className="w-full min-h-[46px] rounded-full border border-white/15 bg-[#191b1f] text-[#f8f8f6] text-[13.5px] font-medium hover:border-white/35 transition-colors disabled:opacity-50"
              >
                {guestLoading ? 'Starting guest session...' : 'Continue as Guest'}
              </button>

              <p className="text-center mt-6 text-[13.5px] text-[#b4b7bf]">
                {isSignup ? 'Already have an account? ' : 'New to Skope? '}
                <button
                  type="button"
                  onClick={() => { setIsSignup((v) => !v); setError(''); setPassword('') }}
                  className="text-white underline underline-offset-4 font-medium bg-transparent border-none p-0"
                >
                  {isSignup ? 'Sign in' : 'Create a free account'}
                </button>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

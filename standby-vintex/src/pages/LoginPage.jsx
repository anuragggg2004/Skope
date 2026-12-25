import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const HIGHLIGHTS = [
  {
    badge: 'Guardrails',
    label: 'Deterministic Eligibility',
    detail: 'Board percentages and entrance percentiles are checked against real IIT, NIT, BITS, and CUET thresholds before classifying colleges.'
  },
  {
    badge: '247 Indexed',
    label: 'Indian Colleges Grounded',
    detail: 'Includes tuition, hostel reality, admission paths, and hidden-gem institutions outside coaching hype.'
  },
  {
    badge: 'Unbiased',
    label: 'Zero Sponsored Listings',
    detail: 'No university advertising or paid placements. Every trade-off and caution is surfaced directly.'
  }
]

const inputCls =
  'w-full bg-[#f8f6f2] border border-black/15 rounded-2xl px-4 py-3 text-[#111111] text-[14px] outline-none focus:border-[#111111] transition-colors placeholder:text-[#78736d]'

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
      <div className="min-h-screen flex items-center justify-center text-[#111111]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-black/15 border-t-[#111111] rounded-full animate-spin mx-auto mb-3" />
          <p className="font-mono text-[11px] text-[#5c5955] uppercase tracking-wider">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen max-w-[1220px] mx-auto px-5 sm:px-8 py-10 flex flex-col lg:flex-row items-center gap-10 font-jakarta">
      {/* Left VinteX Info Cards */}
      <aside className="hidden lg:flex flex-col justify-between w-[46%] space-y-6">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 text-[#111111] no-underline mb-8">
            <span className="w-9 h-9 rounded-full bg-[#111111] text-[#f3cb45] flex items-center justify-center font-mono text-xs font-bold">
              Sk
            </span>
            <span className="font-semibold text-[16px]">Skope</span>
          </Link>

          <h2 className="font-editorial text-[52px] leading-[0.98] text-[#111111] mb-4 font-normal">
            Clarity before you commit four years.
          </h2>
          <p className="text-[15px] text-[#5c5955] leading-relaxed max-w-[400px]">
            Sign in to save your PathReport across devices, or launch immediately in Guest Mode.
          </p>
        </div>

        <div className="space-y-3.5">
          {HIGHLIGHTS.map((item) => (
            <div key={item.label} className="vintex-card p-5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#f3cb45] text-[#111111] font-mono text-[10.5px] font-bold mb-2">
                {item.badge}
              </span>
              <div className="text-sm font-semibold text-[#111111] mb-1">{item.label}</div>
              <p className="text-[13px] text-[#5c5955] leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Studio White Card */}
      <main id="main-content" className="w-full lg:w-[54%] flex justify-center">
        <div className="vintex-card w-full max-w-[440px] p-7 sm:p-9">
          <div className="lg:hidden mb-6">
            <Link to="/" className="inline-flex items-center gap-2 text-[#111111] no-underline text-sm font-semibold">
              ← Back to Skope
            </Link>
          </div>

          {viewMode === 'forgot' ? (
            <div>
              <button
                type="button"
                onClick={() => { setViewMode('login'); setError(''); setForgotSuccess(false) }}
                className="text-[13px] text-[#5c5955] hover:text-[#111111] mb-5 bg-transparent border-none p-0"
              >
                ← Back to sign in
              </button>
              <h1 className="font-editorial text-[36px] leading-tight text-[#111111] mb-2 font-normal">
                Reset your password
              </h1>
              <p className="text-[13.5px] text-[#5c5955] mb-6">
                Enter your email and we will send a password reset link.
              </p>

              {forgotSuccess ? (
                <div className="rounded-2xl p-4 bg-[#dcfce7] border border-emerald-200 text-[13.5px] text-[#15803d]">
                  Reset email sent. Check your inbox and spam folder.
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  {error && (
                    <div role="alert" className="rounded-2xl p-3 bg-[#fef2f2] border border-red-200 text-[13px] text-[#991b1b]">
                      {error}
                    </div>
                  )}
                  <div>
                    <label htmlFor="forgot-email" className="block text-[12.5px] font-semibold text-[#111111] mb-1.5">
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
                    className="w-full min-h-[46px] btn-pill-dark font-semibold"
                  >
                    {forgotLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div>
              <h1 className="font-editorial text-[42px] leading-none text-[#111111] mb-2 font-normal">
                {isSignup ? 'Create your account' : 'Welcome back'}
              </h1>
              <p className="text-[14px] text-[#5c5955] mb-7">
                {isSignup
                  ? 'Save your PathReport and retake diagnostics anytime.'
                  : 'Sign in to view your PathReport or start a new check-in.'}
              </p>

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {error && (
                  <div role="alert" className="rounded-2xl p-3 bg-[#fef2f2] border border-red-200 text-[13px] text-[#991b1b]">
                    {error}
                  </div>
                )}

                {isSignup && (
                  <div>
                    <label htmlFor="signup-name" className="block text-[12.5px] font-semibold text-[#111111] mb-1.5">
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
                  <label htmlFor="email" className="block text-[12.5px] font-semibold text-[#111111] mb-1.5">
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
                    <label htmlFor="password" className="block text-[12.5px] font-semibold text-[#111111]">
                      Password
                    </label>
                    {!isSignup && (
                      <button
                        type="button"
                        onClick={() => { setViewMode('forgot'); setError('') }}
                        className="text-[12px] text-[#4f5de8] font-medium hover:underline bg-transparent border-none p-0"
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
                      className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#5c5955] hover:text-[#111111] bg-transparent border-none px-1.5 py-1"
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  id="submit-btn"
                  disabled={formLoading}
                  className="w-full min-h-[46px] btn-pill-dark font-semibold"
                >
                  {formLoading ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
                </button>
              </form>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-black/10" />
                </div>
                <div className="relative flex justify-center text-[11px]">
                  <span className="px-3 bg-white font-mono text-[#5c5955] uppercase">or</span>
                </div>
              </div>

              <button
                id="guest-btn"
                type="button"
                onClick={handleGuestLogin}
                disabled={guestLoading}
                className="w-full min-h-[46px] rounded-full bg-[#f3cb45] hover:bg-[#eab926] text-[#111111] text-[13.5px] font-semibold transition-colors disabled:opacity-50"
              >
                {guestLoading ? 'Starting guest session...' : 'Continue as Guest ↗'}
              </button>

              <p className="text-center mt-6 text-[13.5px] text-[#5c5955]">
                {isSignup ? 'Already have an account? ' : 'New to Skope? '}
                <button
                  type="button"
                  onClick={() => { setIsSignup((v) => !v); setError(''); setPassword('') }}
                  className="text-[#111111] underline underline-offset-4 font-semibold bg-transparent border-none p-0"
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

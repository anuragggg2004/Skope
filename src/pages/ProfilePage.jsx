import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const [displayName, setDisplayName] = useState(user?.displayName || '')
  const [stream, setStream] = useState('')
  const [city, setCity] = useState('')
  const [targetYear, setTargetYear] = useState('2026')
  const [savedNotice, setSavedNotice] = useState(false)

  const hasSavedReport = Boolean(sessionStorage.getItem('pathreport'))

  useEffect(() => {
    if (!user?.uid) return
    try {
      const saved = localStorage.getItem(`skope_profile_${user.uid}`)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed.displayName) setDisplayName(parsed.displayName)
        if (parsed.stream) setStream(parsed.stream)
        if (parsed.city) setCity(parsed.city)
        if (parsed.targetYear) setTargetYear(parsed.targetYear)
      }
    } catch {
      // Ignore malformed profile storage
    }
  }, [user?.uid])

  const handleSave = (e) => {
    e.preventDefault()
    if (!user?.uid) return

    const payload = {
      displayName: displayName.trim() || user.displayName || 'Student',
      stream: stream.trim(),
      city: city.trim(),
      targetYear
    }
    localStorage.setItem(`skope_profile_${user.uid}`, JSON.stringify(payload))

    try {
      const rawUser = localStorage.getItem('skope_auth_user')
      if (rawUser) {
        const parsedUser = JSON.parse(rawUser)
        localStorage.setItem(
          'skope_auth_user',
          JSON.stringify({ ...parsedUser, displayName: payload.displayName })
        )
      }
    } catch {
      // Ignore local auth cache sync failure
    }

    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const initials = (displayName || user?.email || 'S')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div
      className="min-h-screen text-[#f8fafc] font-jakarta"
      style={{
        backgroundColor: '#050b18',
        backgroundImage:
          'radial-gradient(60% 45% at 50% 0%, rgba(37, 99, 235, 0.16) 0%, transparent 72%)'
      }}
    >
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-8 pt-24 pb-20 space-y-7">
        {/* Header Card */}
        <section className="rounded-[28px] border border-white/10 bg-white/[0.02] p-2.5">
          <div className="rounded-[20px] liquid-glass-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#0a162c] border border-[#2563eb]/45 flex items-center justify-center font-mono text-base font-bold text-[#60a5fa] shadow-[0_0_20px_rgba(37, 99, 235,0.22)] shrink-0">
                {initials}
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#60a5fa] font-semibold mb-1">
                  Student Profile
                </p>
                <h1 className="font-jakarta font-bold text-3xl sm:text-4xl text-white leading-none tracking-[-0.02em]">
                  {displayName || user?.displayName || 'Class 12 Explorer'}
                </h1>
                <p className="text-xs sm:text-sm text-[#cbd5e1] mt-1.5">
                  {user?.isAnonymous ? 'Guest session (saved locally in browser)' : user?.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {hasSavedReport ? (
                <button type="button" onClick={() => navigate('/result')} className="btn-nayo-emerald text-xs min-h-[44px]">
                  Open PathReport ↗
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('skope_assessment_started', 'true')
                    navigate('/form')
                  }}
                  className="btn-nayo-emerald text-xs min-h-[44px]"
                >
                  Start Check-In ↗
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2.5 rounded-full liquid-glass-pill text-xs sm:text-sm font-semibold text-white hover:border-[#60a5fa] min-h-[44px]"
              >
                Sign Out
              </button>
            </div>
          </div>
        </section>

        {/* Editable Profile Form + Status Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <form onSubmit={handleSave} className="md:col-span-7 rounded-[26px] liquid-glass-card p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-jakarta font-bold text-2xl text-white">Profile Details</h2>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
                Personalize your greeting and keep your academic context handy.
              </p>
            </div>

            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-[#cbd5e1] mb-1.5">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-2xl bg-[#050b18]/80 border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#60a5fa] min-h-[44px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-stream" className="block text-xs font-semibold text-[#cbd5e1] mb-1.5">
                  Class 12 Stream
                </label>
                <input
                  id="profile-stream"
                  type="text"
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  placeholder="e.g. PCM, PCB, Commerce"
                  className="w-full rounded-2xl bg-[#050b18]/80 border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#60a5fa] min-h-[44px]"
                />
              </div>

              <div>
                <label htmlFor="profile-city" className="block text-xs font-semibold text-[#cbd5e1] mb-1.5">
                  Current City
                </label>
                <input
                  id="profile-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Delhi, Jaipur, Pune"
                  className="w-full rounded-2xl bg-[#050b18]/80 border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#60a5fa] min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="profile-year" className="block text-xs font-semibold text-[#cbd5e1] mb-1.5">
                Target College Intake Year
              </label>
              <select
                id="profile-year"
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                className="w-full rounded-2xl bg-[#050b18]/80 border border-white/15 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#60a5fa] min-h-[44px]"
              >
                <option value="2026">2026 Admissions</option>
                <option value="2027">2027 Admissions</option>
                <option value="2028">2028 Admissions</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button type="submit" className="btn-nayo-emerald text-xs min-h-[44px]">
                Save Changes
              </button>
              {savedNotice && (
                <span role="status" className="text-xs font-semibold text-[#60a5fa]">
                  Profile saved cleanly.
                </span>
              )}
            </div>
          </form>

          <aside className="md:col-span-5 space-y-5">
            <div className="rounded-[26px] bg-gradient-to-br from-[#2563eb] to-[#60a5fa] text-white p-6 shadow-xl">
              <p className="font-mono text-[11px] uppercase tracking-wider font-bold mb-2">
                Report Status
              </p>
              <h2 className="font-jakarta font-bold text-2xl mb-2">
                {hasSavedReport ? 'PathReport Ready' : 'No Active PathReport'}
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed mb-5">
                {hasSavedReport
                  ? 'Your 15-college mix, reality checks, and AI Counsellor workspace are ready to inspect.'
                  : 'Complete the 8-step conversational check-in to unlock your customized PathReport.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem('skope_retake_active', 'true')
                  sessionStorage.setItem('skope_assessment_started', 'true')
                  navigate('/form')
                }}
                className="w-full py-2.5 rounded-full bg-white text-[#2563eb] text-xs sm:text-sm font-semibold min-h-[44px] hover:bg-[#0a162c] transition-colors"
              >
                {hasSavedReport ? 'Retake Check-In' : 'Begin Check-In'}
              </button>
            </div>

            <div className="rounded-[26px] liquid-glass-card p-6 text-xs text-[#cbd5e1] leading-relaxed">
              <p className="font-semibold text-white text-sm mb-2">Session Privacy</p>
              <p>
                Your check-in answers stay in your active browser session unless you sign in with an account to persist your PathReport.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}

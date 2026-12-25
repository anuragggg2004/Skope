import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

function BrandMark() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2 text-[#f8f8f6] no-underline focus-visible:rounded-md"
    >
      <svg width="20" height="20" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="11" fill="#f97316" />
        <circle cx="50" cy="50" r="28" fill="none" stroke="#f8f8f6" strokeWidth="8" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="#f8f8f6" strokeWidth="6" strokeOpacity="0.45" />
      </svg>
      <span className="font-jakarta text-[16px] font-semibold tracking-[-0.02em]">
        Skope
      </span>
    </Link>
  )
}

function AvatarMenu({ user, logout, onAdmin }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  const initials = (user?.displayName || user?.email || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  useEffect(() => {
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false)
    }
    const onEscape = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEscape)
    }
  }, [])

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
        className="w-10 h-10 rounded-full bg-[#0a162c] border border-[#2563eb]/45 text-[#60a5fa] font-mono text-[12px] font-bold flex items-center justify-center shadow-[0_0_18px_rgba(37, 99, 235,0.28)] hover:border-[#60a5fa] hover:scale-105 transition-all"
      >
        {initials}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] w-56 rounded-2xl bg-[#0a162c]/95 backdrop-blur-xl border border-[#2563eb]/25 shadow-2xl overflow-hidden z-[100]"
        >
          <div className="px-4 py-3 border-b border-white/10">
            <p className="text-[13px] font-semibold text-[#f8f8f6] truncate">
              {user?.displayName || 'Student'}
            </p>
            <p className="text-[11px] text-[#b4b7bf] truncate mt-0.5">
              {user?.email || 'Guest session'}
            </p>
          </div>
          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); navigate('/result') }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#f8f8f6] hover:bg-white/[0.06] bg-transparent border-none"
            >
              My PathReport
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                sessionStorage.setItem('skope_retake_active', 'true')
                sessionStorage.setItem('skope_assessment_started', 'true')
                navigate('/form')
              }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#f8f8f6] hover:bg-white/[0.06] bg-transparent border-none"
            >
              Retake Assessment
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); navigate('/profile') }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#f8f8f6] hover:bg-white/[0.06] bg-transparent border-none"
            >
              Profile
            </button>
            {user?.email?.toLowerCase() === 'atiwary253@gmail.com' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); onAdmin() }}
                className="w-full text-left px-4 py-2.5 text-[13px] text-[#fb923c] hover:bg-white/[0.06] bg-transparent border-none"
              >
                Admin Console
              </button>
            )}
            <div className="h-px bg-white/10 my-1" />
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); logout() }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#f87171] hover:bg-white/[0.06] bg-transparent border-none"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, pathReport, logout } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const isLanding = location.pathname === '/'
  const isDirectory = ['/directory', '/colleges', '/courses'].includes(location.pathname)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onEscape = (e) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [])

  const handlePrimaryCta = () => {
    sessionStorage.setItem('skope_assessment_started', 'true')
    if (user) {
      navigate(pathReport ? '/result' : '/form')
    } else {
      navigate('/login')
    }
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 ${
        isLanding && !scrolled
          ? 'bg-transparent'
          : isDirectory
            ? 'bg-[#0f172a]/95 backdrop-blur-xl border-b border-[#3b82f6]/25'
            : 'bg-[#050b18]/90 backdrop-blur-xl border-b border-white/10'
      }`}
    >
      <div className="max-w-[1220px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <BrandMark />

        {/* High-visibility Nayo liquid-glass pill navigation */}
        <nav
          aria-label="Primary"
          className="hidden sm:flex items-center gap-1.5 rounded-full liquid-glass-pill px-2 py-1.5 text-[13px] font-semibold"
        >
          {isLanding ? (
            <>
              <a
                href="#why-skope"
                className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#60a5fa] hover:border-[#60a5fa] transition-all no-underline"
              >
                How it works
              </a>
              <a
                href="#diagnostic-preview"
                className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#60a5fa] hover:border-[#60a5fa] transition-all no-underline"
              >
                Live Preview
              </a>
              <a
                href="#faq"
                className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#2563eb] hover:border-[#2563eb] transition-all no-underline"
              >
                FAQ
              </a>
              <Link
                to="/directory"
                className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#2563eb] hover:border-[#2563eb] transition-all no-underline"
              >
                All Colleges
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/"
                className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#2563eb] hover:border-[#2563eb] transition-all no-underline"
              >
                Home
              </Link>
              <Link
                to="/directory"
                className={`px-4 py-1.5 rounded-full border transition-all no-underline ${
                  isDirectory
                    ? 'bg-[#2563eb] border-[#2563eb] text-white'
                    : 'bg-white/[0.08] border-white/15 text-white hover:text-white hover:bg-[#2563eb] hover:border-[#2563eb]'
                }`}
              >
                All Colleges
              </Link>
              {user && (
                <Link
                  to="/result"
                  className="px-4 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-white hover:text-white hover:bg-[#60a5fa] hover:border-[#60a5fa] transition-all no-underline"
                >
                  PathReport
                </Link>
              )}
            </>
          )}
          <a
            href="https://discord.gg/ANeWgGASWm"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-1.5 rounded-full bg-[#2563eb]/20 border border-[#60a5fa]/40 text-white hover:bg-[#2563eb] transition-all no-underline"
          >
            Community
          </a>
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <button
                type="button"
                onClick={handlePrimaryCta}
                className={
                  isDirectory
                    ? 'hidden sm:inline-flex items-center gap-2 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-[12.5px] pl-4 pr-2 py-1.5 min-h-[40px] transition-colors shadow-sm'
                    : 'hidden sm:inline-flex btn-nayo-emerald text-[12.5px] pl-4 pr-2 py-1.5 min-h-[40px]'
                }
              >
                <span>{pathReport ? 'Open PathReport' : 'Continue Check-In'}</span>
                <span className={isDirectory ? 'w-6 h-6 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[11px] font-bold' : 'w-6 h-6 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[11px] font-bold'} aria-hidden="true">
                  ↗
                </span>
              </button>
              <AvatarMenu
                user={user}
                logout={logout}
                onAdmin={() => navigate('/admin/login')}
              />
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] hover:border-[#2563eb]/50 text-[13px] font-medium text-white px-4 py-2 min-h-[40px] transition-colors no-underline"
              >
                Sign in
              </Link>
              <button
                type="button"
                onClick={handlePrimaryCta}
                className={
                  isDirectory
                    ? 'inline-flex items-center gap-2 rounded-full bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold text-[12.5px] pl-4 pr-2 py-1.5 min-h-[40px] transition-colors shadow-sm'
                    : 'btn-nayo-emerald text-[12.5px] pl-4 pr-2 py-1.5 min-h-[40px]'
                }
              >
                <span>Start Check-In</span>
                <span className={isDirectory ? 'w-6 h-6 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[11px] font-bold' : 'w-6 h-6 rounded-full bg-white text-[#2563eb] inline-flex items-center justify-center text-[11px] font-bold'} aria-hidden="true">
                  ↗
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg border border-white/15 text-[#f8f8f6] text-[12px] font-mono bg-[#191b1f]/80"
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="md:hidden bg-[#111214] border-t border-white/10 px-5 py-4 flex flex-col gap-1"
        >
          {isLanding ? (
            <>
              <a href="#why-skope" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#f8f8f6] border-b border-white/10">
                How it works
              </a>
              <a href="#diagnostic-preview" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#f8f8f6] border-b border-white/10">
                Live Preview
              </a>
              <a href="#faq" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#f8f8f6] border-b border-white/10">
                FAQ
              </a>
            </>
          ) : (
            <Link to="/" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#f8f8f6] border-b border-white/10">
              Home
            </Link>
          )}
          <Link to="/directory" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#60a5fa] font-medium border-b border-white/10">
            All-India Colleges &amp; Courses
          </Link>
          <a
            href="https://discord.gg/ANeWgGASWm"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="py-3 text-[15px] text-[#f8f8f6] border-b border-white/10"
          >
            Discord Community
          </a>
          <button
            type="button"
            onClick={() => { setMobileOpen(false); handlePrimaryCta() }}
            className="mt-3 btn-pill-light w-full"
          >
            {user ? (pathReport ? 'Open PathReport' : 'Continue Assessment') : 'Start Assessment'}
          </button>
        </nav>
      )}
    </header>
  )
}

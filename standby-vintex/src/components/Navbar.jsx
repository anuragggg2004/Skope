import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

function BrandMark() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 text-[#111111] no-underline focus-visible:rounded-full"
    >
      <span className="w-9 h-9 rounded-full bg-[#111111] text-[#f3cb45] flex items-center justify-center font-mono text-xs font-bold shadow-sm">
        Sk
      </span>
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
        className="w-9 h-9 rounded-full bg-white border border-black/15 text-[#111111] font-jakarta text-[12px] font-semibold flex items-center justify-center hover:border-black/40 shadow-sm transition-colors"
      >
        {initials}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+10px)] w-56 rounded-2xl bg-white border border-black/10 shadow-2xl overflow-hidden z-[100]"
        >
          <div className="px-4 py-3 border-b border-black/10 bg-[#faf8f5]">
            <p className="text-[13px] font-semibold text-[#111111] truncate">
              {user?.displayName || 'Student'}
            </p>
            <p className="text-[11px] text-[#5c5955] truncate mt-0.5">
              {user?.email || 'Guest session'}
            </p>
          </div>
          <div className="py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); navigate('/result') }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#111111] hover:bg-[#f3efe9] bg-transparent border-none"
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
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#111111] hover:bg-[#f3efe9] bg-transparent border-none"
            >
              Retake Assessment
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); navigate('/profile') }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#111111] hover:bg-[#f3efe9] bg-transparent border-none"
            >
              Profile
            </button>
            {user?.email?.toLowerCase() === 'atiwary253@gmail.com' && (
              <button
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); onAdmin() }}
                className="w-full text-left px-4 py-2.5 text-[13px] text-[#4f5de8] font-semibold hover:bg-[#f3efe9] bg-transparent border-none"
              >
                Admin Console
              </button>
            )}
            <div className="h-px bg-black/10 my-1" />
            <button
              type="button"
              role="menuitem"
              onClick={() => { setOpen(false); logout() }}
              className="w-full text-left px-4 py-2.5 text-[13px] text-[#b91c1c] hover:bg-[#fef2f2] bg-transparent border-none"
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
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
        scrolled
          ? 'bg-[#f3efe9]/90 backdrop-blur-md border-b border-black/10'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-[1260px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <BrandMark />

        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[13.5px] font-medium text-[#5c5955]">
          {isLanding ? (
            <>
              <a href="#why-skope" className="hover:text-[#111111] transition-colors">
                How it works
              </a>
              <a href="#diagnostic-preview" className="hover:text-[#111111] transition-colors">
                Live Preview
              </a>
              <a href="#faq" className="hover:text-[#111111] transition-colors">
                FAQ
              </a>
            </>
          ) : (
            <>
              <Link to="/" className="hover:text-[#111111] transition-colors">
                Workspace
              </Link>
              {user && (
                <Link to="/result" className="hover:text-[#111111] transition-colors">
                  PathReport
                </Link>
              )}
            </>
          )}
          <a
            href="https://discord.gg/ANeWgGASWm"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#111111] transition-colors"
          >
            Community
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="hidden sm:inline-flex btn-pill-dark text-[13px] px-4 py-2 min-h-[40px]"
              >
                {pathReport ? 'Open PathReport' : 'Start Check-In'}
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
                className="hidden sm:inline-block text-[13.5px] font-semibold text-[#111111] px-3 py-2"
              >
                Sign in
              </Link>
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="btn-pill-dark text-[13px] px-5 py-2 min-h-[42px]"
              >
                Ask AI to start
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full border border-black/15 text-[#111111] text-[12px] font-mono bg-white"
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="md:hidden bg-white border-t border-black/10 px-5 py-4 flex flex-col gap-1 shadow-xl"
        >
          {isLanding ? (
            <>
              <a href="#why-skope" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#111111] border-b border-black/10">
                How it works
              </a>
              <a href="#diagnostic-preview" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#111111] border-b border-black/10">
                Live Preview
              </a>
              <a href="#faq" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#111111] border-b border-black/10">
                FAQ
              </a>
            </>
          ) : (
            <Link to="/" onClick={() => setMobileOpen(false)} className="py-3 text-[15px] text-[#111111] border-b border-black/10">
              Workspace
            </Link>
          )}
          <a
            href="https://discord.gg/ANeWgGASWm"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setMobileOpen(false)}
            className="py-3 text-[15px] text-[#111111] border-b border-black/10"
          >
            Discord Community
          </a>
          <button
            type="button"
            onClick={() => { setMobileOpen(false); handlePrimaryCta() }}
            className="mt-3 btn-pill-dark w-full min-h-[44px]"
          >
            {user ? (pathReport ? 'Open PathReport' : 'Start Check-In') : 'Ask AI to start'}
          </button>
        </nav>
      )}
    </header>
  )
}

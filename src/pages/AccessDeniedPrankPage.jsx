import { Link } from 'react-router-dom'

export default function AccessDeniedPrankPage({ attemptedPath = '/admin' }) {
  return (
    <div
      className="min-h-screen text-[#f8fafc] font-jakarta flex items-center justify-center px-5 py-16 relative overflow-hidden"
      style={{
        backgroundColor: '#040e14',
        backgroundImage:
          'radial-gradient(50% 45% at 50% 28%, rgba(37, 99, 235, 0.16) 0%, rgba(4, 14, 20, 0) 75%)'
      }}
    >
      {/* Double-bezel security shield card */}
      <main className="max-w-lg w-full rounded-[30px] border border-white/10 bg-white/[0.02] p-2.5 shadow-2xl">
        <div className="rounded-[22px] border border-white/15 bg-[#0a162c]/90 backdrop-blur-xl p-8 sm:p-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#2563eb] text-white font-mono text-[11px] font-bold uppercase tracking-wider mb-6">
            100% Protected · 403
          </div>

          {/* Crisp SVG Security Padlock */}
          <div className="w-16 h-16 rounded-2xl mx-auto mb-5 bg-[#0f2242] border border-[#2563eb]/35 flex items-center justify-center shadow-lg">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="10" rx="3" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              <circle cx="12" cy="16" r="1.3" fill="#2563eb" />
            </svg>
          </div>

          <h1 className="font-jakarta font-bold tracking-[-0.03em] text-4xl sm:text-5xl text-white leading-none mb-4">
            Nice try, buddy.
          </h1>

          <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed mb-4">
            Typing <code className="font-mono text-xs px-2 py-0.5 rounded bg-black/50 text-[#60a5fa]">{attemptedPath}</code> straight into the URL bar will not unlock the dashboard.
          </p>

          <p className="text-xs text-[#94a3b8] leading-relaxed mb-8">
            Admin routes enforce cryptographic JWT verification on the server before mounting anything. Your shortcut stopped at the firewall.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#09090b] font-semibold text-sm px-6 py-2.5 min-h-[44px] hover:bg-[#f1f4f7] transition-colors no-underline"
            >
              Back to Skope ↗
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-full border border-white/20 text-white text-sm font-medium px-5 py-2.5 min-h-[44px] hover:border-white/45 transition-colors no-underline"
            >
              Student Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

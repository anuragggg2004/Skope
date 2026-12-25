import { Link } from 'react-router-dom'

export default function AccessDeniedPrankPage({ attemptedPath = '/admin' }) {
  return (
    <div className="min-h-screen text-[#111111] font-jakarta flex items-center justify-center px-5 py-16">
      <main className="vintex-card max-w-lg w-full p-8 sm:p-10 text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-[#d63b2f] text-white font-mono text-[11px] font-semibold uppercase tracking-wider mb-6">
          403 · Restricted Zone
        </span>

        <h1 className="font-editorial text-5xl sm:text-6xl text-[#111111] leading-none mb-4 font-normal">
          Nice try, buddy.
        </h1>

        <p className="text-sm sm:text-base text-[#5c5955] leading-relaxed mb-4">
          Typing <code className="font-mono text-xs px-2 py-0.5 rounded bg-[#f3efe9] text-[#111111]">{attemptedPath}</code> straight into the URL bar will not unlock the dashboard.
        </p>

        <p className="text-xs text-[#5c5955] leading-relaxed mb-8">
          Protected routes require a verified founder session signed by the server.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn-pill-dark text-sm min-h-[44px] no-underline">
            Back to Skope ↗
          </Link>
          <Link to="/login" className="btn-pill-soft text-sm min-h-[44px] no-underline">
            Student Sign In
          </Link>
        </div>
      </main>
    </div>
  )
}

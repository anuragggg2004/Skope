import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'

export default function NotFoundPage() {
  const navigate = useNavigate()
  const [countdown, setCountdown] = useState(10)

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          navigate('/')
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [navigate])

  return (
    <div className="min-h-screen bg-[#111214] text-[#f8f8f6] font-jakarta flex flex-col pt-16">
      <Navbar />

      <main id="main-content" className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-[460px] w-full rounded-2xl bg-[#191b1f] border border-white/10 p-8 text-center">
          <div className="font-editorial text-[88px] leading-none text-[#f59e0b] mb-3">
            404
          </div>
          <h1 className="font-editorial text-[32px] leading-tight text-white mb-2 font-normal">
            Page not found
          </h1>
          <p className="text-[14px] text-[#b4b7bf] leading-relaxed mb-7">
            The route you requested does not exist on Skope.
          </p>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full min-h-[44px] btn-pill-light font-semibold mb-4"
          >
            Return to Homepage
          </button>

          <p className="font-mono text-[11px] text-[#b4b7bf]">
            Redirecting in {countdown}s
          </p>
        </div>
      </main>
    </div>
  )
}

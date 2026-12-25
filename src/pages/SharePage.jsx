import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar'

const SHARE_URL = 'https://anuraggg.tech'
const SHARE_TEXT =
  'Check out Skope, an AI career and college guidance platform for Indian Class 12 students with hidden-gem colleges and eligibility guardrails.'

export default function SharePage() {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(SHARE_URL)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Skope | Class 12 Career Guidance',
          text: SHARE_TEXT,
          url: SHARE_URL
        })
      } catch {}
    }
  }

  const shareOptions = [
    {
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT}\n\n${SHARE_URL}`)}`
    },
    {
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(SHARE_TEXT)}&url=${encodeURIComponent(SHARE_URL)}`
    },
    {
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(SHARE_URL)}`
    }
  ]

  return (
    <div className="min-h-screen bg-[#111214] text-[#f8f8f6] font-jakarta pt-20 pb-16">
      <Navbar />

      <main id="main-content" className="max-w-[640px] mx-auto px-5 pt-8">
        <h1 className="font-editorial text-[44px] sm:text-[52px] leading-none text-white mb-3 font-normal">
          Share Skope with a friend.
        </h1>
        <p className="text-[14.5px] text-[#b4b7bf] leading-relaxed mb-8">
          Help classmates skip blind coaching defaults and see real college options matched to their marks and family budget.
        </p>

        <div className="rounded-2xl bg-[#191b1f] border border-white/10 p-6 mb-6">
          <div className="flex items-center gap-2 bg-[#111214] border border-white/10 rounded-xl px-4 py-3 mb-5">
            <span className="font-mono text-[13px] text-[#f8f8f6] flex-1 truncate">{SHARE_URL}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[36px] px-3.5 rounded-lg bg-white text-[#111214] font-mono text-[11.5px] font-semibold border-none shrink-0"
            >
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-4">
            {shareOptions.map((opt) => (
              <a
                key={opt.label}
                href={opt.href}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] flex items-center justify-center rounded-xl bg-[#111214] border border-white/10 text-[13px] font-medium text-[#f8f8f6] hover:border-white/30 transition-colors"
              >
                {opt.label}
              </a>
            ))}
          </div>

          {typeof navigator !== 'undefined' && navigator.share && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full min-h-[44px] btn-pill-light font-semibold"
            >
              Share via device apps
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/form')}
          className="btn-ghost text-[13.5px]"
        >
          Start your own PathReport
        </button>
      </main>
    </div>
  )
}

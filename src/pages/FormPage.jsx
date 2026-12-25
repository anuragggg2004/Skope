import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth, getAuthHeaders } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'
import ChatMessage from '../components/ChatMessage'

const TOTAL_STEPS = 8

const STARTER_CARDS = [
  {
    id: 'stream',
    tag: 'Stream Check',
    title: 'PCM / PCB / Commerce, genuinely confused',
    subtitle: 'Tell Skope what Class 12 feels like right now',
    prompt: "I'm in Class 12 right now and honestly picked my stream on autopilot. Help me figure out what actually fits."
  },
  {
    id: 'reality',
    tag: 'Reality Check',
    title: 'Scoring around 75 to 85%, no top rank yet',
    subtitle: 'Skip the hype and show real colleges',
    prompt: "Expecting roughly 75 to 85% in boards with no guaranteed top entrance rank yet. I want realistic options, not fairy tales."
  },
  {
    id: 'offbeat',
    tag: 'Alt Pathways',
    title: 'Want design, tech + business, or alt degrees',
    subtitle: 'Not forcing myself into a random rat race',
    prompt: "I do not want pure rote prep or generic engineering. I want tech, design, product, or business paths that actually pay."
  }
]

const FALLBACK_GREETING =
  "Alright, Class 12 check-in. Tell me your stream right now and whether you actually chose it or just got spawned into it."

export default function FormPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [chatHistory, setChatHistory] = useState(() => {
    try {
      const saved = sessionStorage.getItem('skope_chatHistory')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [chatInput, setChatInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(false)
  const [error, setError] = useState('')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const initCalledRef = useRef(false)

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : 'friend'
  const userInitials = (user?.displayName || user?.email || 'U')
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  const userAnswers = chatHistory.filter((m) => m.role === 'user')
  const completedSteps = Math.min(userAnswers.length, TOTAL_STEPS)
  const progress = Math.round((completedSteps / TOTAL_STEPS) * 100)
  const isWelcomeState = completedSteps === 0 && chatHistory.length <= 1

  useEffect(() => {
    sessionStorage.setItem('skope_chatHistory', JSON.stringify(chatHistory))
  }, [chatHistory])

  useEffect(() => {
    if (!isWelcomeState) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [chatHistory, loading, isWelcomeState])

  const startConversation = async () => {
    setBootstrapping(true)
    setError('')
    try {
      const res = await fetch('/api/conversation-start', {
        method: 'POST',
        headers: getAuthHeaders()
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Could not reach Skope counsellor.')
      }
      const data = await res.json()
      const openingText = data?.question?.trim() || FALLBACK_GREETING
      setChatHistory([{ role: 'assistant', content: openingText }])
    } catch (err) {
      setError(err.message || 'Connection issue. Using offline starter prompt.')
      setChatHistory([{ role: 'assistant', content: FALLBACK_GREETING }])
    } finally {
      setBootstrapping(false)
    }
  }

  useEffect(() => {
    if (chatHistory.length === 0 && !initCalledRef.current) {
      initCalledRef.current = true
      startConversation()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchNextAdaptiveQuestion = async (updatedHistory, attempt = 0) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/next-question', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          answers: { q1: 'Dynamic Mode Active' },
          chatHistory: updatedHistory
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || 'Failed to fetch the next question.')
      }

      const data = await res.json()
      const nextQuestion = data?.question?.trim()
      if (!nextQuestion) {
        throw new Error('Skope returned an empty reply. Please try again.')
      }

      setChatHistory((prev) => [...prev, { role: 'assistant', content: nextQuestion }])
    } catch (err) {
      if (attempt < 1) {
        return fetchNextAdaptiveQuestion(updatedHistory, attempt + 1)
      }
      setError(err.message || 'Something slipped on the network. Try sending again or retry.')
    } finally {
      setLoading(false)
    }
  }

  const handleRestart = () => {
    if (loading || bootstrapping) return
    sessionStorage.removeItem('skope_chatHistory')
    sessionStorage.removeItem('skope_phase1')
    setChatHistory([])
    setChatInput('')
    setError('')
    initCalledRef.current = true
    startConversation()
  }

  const handleSendMessage = async (overrideText) => {
    const rawText = typeof overrideText === 'string' ? overrideText : chatInput
    const trimmed = rawText.trim()
    if (!trimmed || loading || bootstrapping) return

    setError('')
    const updatedHistory = [...chatHistory, { role: 'user', content: trimmed }]
    const updatedUserAnswers = updatedHistory
      .filter((m) => m.role === 'user')
      .map((m) => m.content)

    setChatHistory(updatedHistory)
    if (typeof overrideText !== 'string') {
      setChatInput('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    }

    if (updatedUserAnswers.length >= TOTAL_STEPS) {
      const phase1Payload = {
        q1: updatedUserAnswers[0] || 'Not provided',
        q2: updatedUserAnswers[1] || 'Not provided',
        q3: updatedUserAnswers[2] || 'Not provided',
        q4: updatedUserAnswers[3] || 'Not provided',
        q5: updatedUserAnswers.slice(4).join(' | ') || 'Not provided'
      }
      sessionStorage.setItem('skope_phase1', JSON.stringify(phase1Payload))
      sessionStorage.setItem('skope_chatHistory', JSON.stringify(updatedHistory))
      sessionStorage.removeItem('skope_retake_active')
      navigate('/preferences')
      return
    }

    await fetchNextAdaptiveQuestion(updatedHistory, 0)
  }

  const handleTextareaResize = (e) => {
    const el = e.target
    setChatInput(el.value)
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const openingQuestion = chatHistory[0]?.content || FALLBACK_GREETING

  return (
    <div
      className="min-h-screen flex flex-col bg-[#050b18] text-[#f8fafc] relative overflow-x-hidden font-jakarta"
      style={{
        backgroundImage:
          'radial-gradient(60% 45% at 50% 0%, rgba(37, 99, 235, 0.20) 0%, rgba(7, 21, 29, 0) 80%)'
      }}
    >
      <Navbar />

      {/* Top progress strip */}
      <div className="relative z-10 mt-16 border-b border-white/15 bg-[#050b18]/85 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#60a5fa] font-semibold">
              Diagnostic Check-In
            </span>
            <span className="text-white/25" aria-hidden="true">/</span>
            <span className="text-xs text-[#cbd5e1] font-medium">
              Step {completedSteps} of {TOTAL_STEPS}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block w-28 h-2 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-gradient-to-r from-[#2563eb] to-[#60a5fa] rounded-full transition-all duration-300"
                style={{ width: `${Math.max(progress, 10)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleRestart}
              disabled={loading || bootstrapping}
              className="text-xs font-semibold text-white px-3.5 py-1.5 rounded-full liquid-glass-pill hover:border-[#60a5fa] transition-colors min-h-[34px] disabled:opacity-40"
            >
              Restart
            </button>
          </div>
        </div>
      </div>

      {/* Main chat canvas */}
      <main className="relative z-10 flex-1 flex flex-col max-w-4xl w-full mx-auto px-4 sm:px-6 pt-6 pb-36">
        {isWelcomeState ? (
          <div className="flex-1 flex flex-col justify-between py-4 sm:py-8">
            <div className="max-w-2xl mx-auto text-center my-auto pt-4 pb-8">
              <div className="w-12 h-12 rounded-2xl liquid-glass-card border border-[#2563eb]/45 flex items-center justify-center mx-auto mb-5 shadow-[0_0_20px_rgba(37, 99, 235,0.22)]">
                <span className="font-mono text-sm font-bold text-[#60a5fa]">{userInitials}</span>
              </div>

              <p className="text-base sm:text-lg text-[#cbd5e1] font-medium mb-2">
                Hi, {firstName}
              </p>

              <h1 className="font-jakarta font-bold text-4xl sm:text-5xl md:text-6xl text-white leading-[1.04] tracking-[-0.03em] mb-5">
                What are we figuring out?
              </h1>

              {bootstrapping ? (
                <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full liquid-glass-pill text-sm text-[#cbd5e1]">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#60a5fa] border-t-transparent animate-spin" aria-hidden="true" />
                  <span>Loading your opening prompt...</span>
                </div>
              ) : (
                <p className="text-sm sm:text-base text-white leading-relaxed max-w-xl mx-auto liquid-glass-card rounded-2xl px-6 py-4">
                  {openingQuestion}
                </p>
              )}
            </div>

            {/* High-Contrast Liquid Glass Starter Boxes */}
            <div className="w-full max-w-3xl mx-auto">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#94a3b8] text-center mb-3">
                Or tap a quick starter to reply
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {STARTER_CARDS.map((card, idx) => (
                  <button
                    key={card.id}
                    type="button"
                    disabled={loading || bootstrapping}
                    onClick={() => handleSendMessage(card.prompt)}
                    className="group text-left p-5 rounded-2xl liquid-glass-card hover:border-[#60a5fa] transition-all flex flex-col justify-between gap-3.5 min-h-[136px] disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#2563eb]/20 border border-[#2563eb]/45 font-mono text-[10.5px] font-bold text-[#60a5fa]">
                        0{idx + 1} · {card.tag}
                      </span>
                      <span className="text-xs text-[#cbd5e1] group-hover:text-[#60a5fa] transition-colors" aria-hidden="true">
                        ↗
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white leading-snug mb-1">
                        {card.title}
                      </p>
                      <p className="text-xs text-[#cbd5e1] leading-relaxed">
                        {card.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 space-y-4 pt-2">
            {chatHistory.map((msg, idx) => (
              <ChatMessage
                key={idx}
                message={msg}
                isLatest={idx === chatHistory.length - 1}
                onType={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
              />
            ))}

            {loading && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl liquid-glass-card w-fit text-xs text-[#cbd5e1]">
                <span className="w-3.5 h-3.5 rounded-full border-2 border-[#60a5fa] border-t-transparent animate-spin" aria-hidden="true" />
                <span>Skope is thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 max-w-2xl mx-auto w-full px-4 py-3 rounded-2xl bg-red-950/60 border border-red-400/40 text-xs sm:text-sm text-red-200 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchNextAdaptiveQuestion(chatHistory, 0)}
              disabled={loading || chatHistory.length === 0}
              className="px-3 py-1.5 rounded-full bg-red-500/25 hover:bg-red-500/40 text-white font-semibold shrink-0 min-h-[36px] disabled:opacity-40"
            >
              Retry
            </button>
          </div>
        )}
      </main>

      {/* Bottom Floating Liquid Glass Pill Composer (Aligned center vertically) */}
      <div className="fixed bottom-0 inset-x-0 z-30 pb-5 pt-6 bg-gradient-to-t from-[#050b18] via-[#050b18]/95 to-transparent pointer-events-none">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pointer-events-auto">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRestart}
              disabled={loading || bootstrapping}
              aria-label="Restart check-in"
              title="Restart check-in"
              className="btn-nayo-icon w-12 h-12 shrink-0 liquid-glass-pill disabled:opacity-40"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>

            <div className="flex-1 flex items-center gap-2 rounded-full liquid-glass-pill focus-within:border-[#60a5fa] pl-5 pr-1.5 py-1.5 min-h-[54px] transition-colors">
              <textarea
                ref={textareaRef}
                rows={1}
                value={chatInput}
                onChange={handleTextareaResize}
                onKeyDown={handleKeyDown}
                disabled={loading || bootstrapping}
                aria-label="Reply to Skope counsellor"
                placeholder={
                  completedSteps === TOTAL_STEPS - 1
                    ? 'Last answer before choosing your budget & cities...'
                    : 'Type your honest answer...'
                }
                className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder-[#cbd5e1]/75 resize-none focus:outline-none py-2 leading-snug max-h-[120px]"
              />

              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={!chatInput.trim() || loading || bootstrapping}
                className="shrink-0 btn-nayo-emerald px-5 py-2.5 min-h-[44px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>{completedSteps >= TOTAL_STEPS - 1 ? 'Finish' : 'Send'}</span>
                <span aria-hidden="true">↗</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState, useRef, useEffect } from 'react'
import { renderFormattedText } from '../utils/renderFormattedText'

const FAQ = [
  {
    keywords: ['what is skope', 'how does skope work', 'what does skope do', 'what is this'],
    answer: 'Skope is a career discovery platform for Indian Class 12 students. After an 8-step adaptive chat and budget filter, it generates a PathReport with matched careers, 15 colleges (including hidden gems), and a 30-day plan.'
  },
  {
    keywords: ['pathreport', 'path report', 'what is a pathreport', 'what is pathreport'],
    answer: 'A PathReport breaks down your strengths, gaps, 3 primary careers, 15 tiered colleges with student verdicts, niche courses, and a 30-day action checklist.'
  },
  {
    keywords: ['is my data private', 'data privacy', 'data safe', 'information safe', 'secure', 'privacy'],
    answer: 'Your diagnostic inputs stay tied to your session or account only and are not sold or shared with third-party college marketers.'
  },
  {
    keywords: ['how long', 'time does it take', 'how much time', 'duration'],
    answer: 'Expect roughly 7 to 10 minutes end-to-end: 8 short chat turns, budget and city selection, then 30 to 60 seconds to compile the report.'
  },
  {
    keywords: ['cost', 'free', 'paid', 'price', 'subscription', 'money'],
    answer: 'Skope is free to use. You can sign up with email or try immediately via Guest Mode.'
  },
  {
    keywords: ['hidden gem', 'hidden gems', 'lesser known', 'unknown colleges'],
    answer: 'Hidden gems are strong institutions outside typical coaching hype, such as Plaksha University, DAIICT, IISER campuses, Krea University, and Shiv Nadar University.'
  },
  {
    keywords: ['download', 'pdf', 'save', 'share', 'export'],
    answer: 'From your PathReport page, click Download PDF to print or save all sections, or Export Story to save a summary image.'
  }
]

function findAnswer(input) {
  const q = input.toLowerCase()
  for (const item of FAQ) {
    if (item.keywords.some((kw) => q.includes(kw))) {
      return item.answer
    }
  }
  return 'I can answer questions on how Skope works, what a PathReport includes, hidden gem colleges, privacy, and PDF export.'
}

export default function HelpBot() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Questions about Skope, hidden gem colleges, or how the diagnostic works? Ask here.' }
  ])
  const [input, setInput] = useState('')
  const messagesEndRef = useRef(null)

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && open) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const handleSend = () => {
    const q = input.trim()
    if (!q) return
    const answer = findAnswer(q)
    setMessages((prev) => [...prev, { role: 'user', text: q }, { role: 'bot', text: answer }])
    setInput('')
  }

  const quickQuestions = [
    'What is a PathReport?',
    'What are hidden gem colleges?',
    'Is my data private?',
    'Can I download my report?'
  ]

  return (
    <>
      <button
        id="helpbot-toggle"
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close help assistant' : 'Open help assistant'}
        className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-full bg-white text-[#111214] border border-[#e5e4df] shadow-xl flex items-center justify-center font-mono text-[14px] font-bold hover:bg-[#f1f0ec] transition-colors"
      >
        {open ? '×' : '?'}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Skope Help Assistant"
          className="fixed bottom-20 right-6 z-50 w-[350px] max-w-[calc(100vw-24px)] rounded-2xl overflow-hidden bg-[#191b1f] border border-white/15 shadow-2xl"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#111214]">
            <div>
              <div className="font-jakarta text-[13.5px] font-semibold text-white">Skope Help</div>
              <div className="font-mono text-[10px] text-[#b4b7bf]">Instant answers</div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help dialog"
              className="w-8 h-8 rounded-md text-[#b4b7bf] hover:text-white bg-transparent border-none text-[16px]"
            >
              ×
            </button>
          </div>

          <div className="max-h-[260px] overflow-y-auto px-4 py-3.5 space-y-2.5">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3.5 py-2 text-[12.5px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-white text-[#111214] rounded-[14px_14px_4px_14px] font-medium'
                      : 'bg-[#22252b] border border-white/10 text-[#f8f8f6] rounded-[14px_14px_14px_4px]'
                  }`}
                >
                  {renderFormattedText(msg.text, { isUser: msg.role === 'user' })}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {messages.length <= 1 && (
            <div className="px-4 pb-3 flex flex-wrap gap-1.5">
              {quickQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    const answer = findAnswer(q)
                    setMessages((prev) => [...prev, { role: 'user', text: q }, { role: 'bot', text: answer }])
                  }}
                  className="text-[11px] text-[#f8f8f6]/80 bg-[#111214] border border-white/10 rounded-full px-2.5 py-1 hover:border-white/30"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 px-4 py-3 border-t border-white/10 bg-[#111214]">
            <label htmlFor="helpbot-input" className="sr-only">Ask a question</label>
            <input
              id="helpbot-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSend() }}
              placeholder="Ask a question..."
              className="flex-1 bg-[#191b1f] border border-white/15 rounded-full px-3.5 py-2 text-[12.5px] text-white outline-none focus:border-[#d97706] placeholder:text-[#71717a]"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim()}
              className="min-h-[36px] px-3.5 rounded-full bg-white text-[#111214] text-[12px] font-semibold disabled:opacity-35 border-none"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  )
}

import { useState, useEffect } from 'react'
import { renderFormattedText } from '../utils/renderFormattedText'

function TypewriterText({ text, speed = 8, isUser = false, onType, onComplete }) {
  const [displayedText, setDisplayedText] = useState('')

  useEffect(() => {
    let index = 0
    setDisplayedText('')

    const interval = setInterval(() => {
      if (index < text.length) {
        const charsToTake = Math.min(3, text.length - index)
        setDisplayedText(text.substring(0, index + charsToTake))
        index += charsToTake
        if (onType) requestAnimationFrame(onType)
      } else {
        clearInterval(interval)
        if (onComplete) onComplete()
      }
    }, speed)

    return () => clearInterval(interval)
  }, [text, speed])

  return renderFormattedText(displayedText, { isUser, streaming: true })
}

export default function ChatMessage({ message, isLatest, onType }) {
  const isUser = message.role === 'user'
  const [copied, setCopied] = useState(false)
  const [typingComplete, setTypingComplete] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const shouldType = !isUser && isLatest && !typingComplete

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} items-start w-full group relative`}>
      {!isUser && (
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-full bg-[#0a162c] border border-[#2563eb]/40 flex items-center justify-center shrink-0 mr-2.5 mt-0.5 shadow-sm"
        >
          <svg width="16" height="16" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="14" fill="#60a5fa" />
            <circle cx="50" cy="50" r="34" fill="none" stroke="#f8fafc" strokeWidth="9" strokeOpacity="0.85" />
          </svg>
        </div>
      )}

      <div className="relative max-w-[82%]">
        <div
          className={`px-4 py-3 font-jakarta text-[13.5px] leading-[1.6] ${
            isUser
              ? 'bg-gradient-to-r from-[#2563eb] to-[#60a5fa] text-white rounded-[18px_18px_4px_18px] font-semibold shadow-md'
              : 'liquid-glass-card text-[#f8fafc] rounded-[18px_18px_18px_4px] pr-10'
          }`}
        >
          {shouldType ? (
            <TypewriterText
              text={message.content}
              isUser={isUser}
              onType={onType}
              onComplete={() => setTypingComplete(true)}
            />
          ) : (
            renderFormattedText(message.content, { isUser })
          )}
        </div>

        {!isUser && (!shouldType || typingComplete) && (
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy message"
            className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity bg-[#111214] border border-white/15 rounded-md p-1.5 text-[#b4b7bf] hover:text-white"
          >
            {copied ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
          </button>
        )}
      </div>
    </div>
  )
}

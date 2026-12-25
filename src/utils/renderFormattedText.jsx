import React from 'react'

/**
 * Parses safe inline markdown (**bold**, *italic*, `code`, [label](https://...))
 * into crisp React nodes without exposing raw asterisk tokens.
 */
function parseInlineTokens(text, { isUser = false, streaming = false, light = false } = {}, keyPrefix = 't') {
  if (!text) return null

  let source = String(text)

  // While streaming, if there is an unclosed "**" at the tail, hide the raw "**"
  // and close it virtually so bold words type smoothly without flickering asterisks.
  if (streaming) {
    const markerMatches = source.match(/\*\*/g)
    if (markerMatches && markerMatches.length % 2 === 1) {
      source = `${source}**`
    }
  }

  const tokenRegex = /(\*\*[\s\S]+?\*\*|`[^`\n]+`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(?<!\*)\*(?!\*)([^*\n]+?)(?<!\*)\*(?!\*))/g
  const nodes = []
  let lastIndex = 0
  let match
  let idx = 0

  while ((match = tokenRegex.exec(source)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(source.slice(lastIndex, match.index))
    }

    const token = match[0]
    const k = `${keyPrefix}-${idx++}`

    if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2)
      nodes.push(
        <strong
          key={k}
          className={
            isUser
              ? 'font-bold text-white'
              : light
                ? 'font-semibold text-[#0f172a]'
                : 'font-semibold text-white'
          }
        >
          {inner}
        </strong>
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className={`px-1.5 py-0.5 rounded text-[12px] font-mono ${
            isUser
              ? 'bg-white/20 text-white'
              : light
                ? 'bg-[#eff6ff] text-[#1d4ed8]'
                : 'bg-white/10 text-[#60a5fa]'
          }`}
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={k}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 ${
            isUser
              ? 'text-white font-semibold'
              : light
                ? 'text-[#2563eb] font-semibold hover:text-[#1e40af]'
                : 'text-[#60a5fa] hover:text-white'
          }`}
        >
          {match[2]}
        </a>
      )
    } else if (match[4]) {
      nodes.push(
        <em key={k} className="italic opacity-95">
          {match[4]}
        </em>
      )
    } else {
      nodes.push(token)
    }

    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < source.length) {
    nodes.push(source.slice(lastIndex))
  }

  return nodes
}

export function renderFormattedText(rawText, options = {}) {
  if (!rawText) return null
  const lines = String(rawText).split('\n')

  return (
    <div className="space-y-1.5">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim()
        if (!trimmed) {
          return <div key={`sp-${lineIdx}`} className="h-1" />
        }

        // Heading lines (### Heading or ## Heading)
        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/)
        if (headingMatch) {
          return (
            <div
              key={`h-${lineIdx}`}
              className={`font-semibold ${
                options.isUser
                  ? 'text-white'
                  : options.light
                    ? 'text-[#1d4ed8]'
                    : 'text-[#60a5fa]'
              }`}
            >
              {parseInlineTokens(headingMatch[1], options, `hl-${lineIdx}`)}
            </div>
          )
        }

        // Bullet lines (- item or * item)
        const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/)
        if (bulletMatch) {
          return (
            <div key={`b-${lineIdx}`} className="flex items-start gap-2 pl-1">
              <span
                aria-hidden="true"
                className={`mt-[7px] w-1.5 h-1.5 rounded-full shrink-0 ${
                  options.isUser
                    ? 'bg-[#050b18]'
                    : options.light
                      ? 'bg-[#2563eb]'
                      : 'bg-[#60a5fa]'
                }`}
              />
              <span>{parseInlineTokens(bulletMatch[1], options, `bl-${lineIdx}`)}</span>
            </div>
          )
        }

        // Numbered list lines (1. item)
        const numMatch = trimmed.match(/^(\d+\.)\s+(.+)$/)
        if (numMatch) {
          return (
            <div key={`n-${lineIdx}`} className="flex items-start gap-2 pl-0.5">
              <span
                className={`font-mono text-[11.5px] mt-[2px] shrink-0 ${
                  options.isUser ? 'text-white font-bold' : 'text-[#60a5fa]'
                }`}
              >
                {numMatch[1]}
              </span>
              <span>{parseInlineTokens(numMatch[2], options, `nl-${lineIdx}`)}</span>
            </div>
          )
        }

        return (
          <p key={`p-${lineIdx}`} className="m-0">
            {parseInlineTokens(line, options, `pl-${lineIdx}`)}
          </p>
        )
      })}
    </div>
  )
}

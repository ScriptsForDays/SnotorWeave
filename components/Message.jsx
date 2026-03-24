import { useState } from 'react'

function parseAssistantContent(content = '') {
  const blockPattern = /```([\w+-]*)\n?([\s\S]*?)```/
  const match = content.match(blockPattern)

  if (!match) {
    return {
      summary: content.trim(),
      code: '',
      language: ''
    }
  }

  const before = content.slice(0, match.index).trim()
  const after = content.slice((match.index || 0) + match[0].length).trim()

  return {
    summary: [before, after].filter(Boolean).join('\n\n').trim(),
    code: match[2].trim(),
    language: (match[1] || '').trim()
  }
}

export default function Message({ m, onRemove }) {
  const isUser = m.role === 'user'
  const [copied, setCopied] = useState(false)
  const parsed = !isUser ? parseAssistantContent(m.content) : null
  const hasCode = !isUser && Boolean(parsed?.code)

  async function handleCopy() {
    const copyValue = !isUser && parsed?.code ? parsed.code : m.content
    if (!copyValue) return

    try {
      await navigator.clipboard.writeText(copyValue)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={`msg ${isUser ? 'user' : 'assistant'}`}>
      <div className={`bubble ${isUser ? 'user-bubble' : 'assistant-bubble'} ${m.status || ''}`}>
        {!isUser && (
          <div className="bubble-toolbar">
            {!hasCode ? (
              <button className="bubble-action" type="button" onClick={handleCopy}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            ) : null}
            <button className="bubble-action bubble-close" type="button" onClick={() => onRemove?.(m.id)}>
              x
            </button>
          </div>
        )}

        {m.status === 'loading' ? (
          <div className="message-loading">Thinking...</div>
        ) : (
          <>
            {!isUser && (
              <div className="bubble-meta">
                <span>
                  {m.provider === 'ollama'
                    ? 'Local AI'
                    : m.provider === 'llama.cpp'
                      ? 'Workspace AI'
                      : m.provider === 'offline'
                        ? 'Offline Fallback'
                        : 'AI'}
                </span>
                {m.detectedLanguage ? <span>{m.detectedLanguage}</span> : null}
              </div>
            )}

            {!isUser && parsed?.summary ? <div className="message-summary">{parsed.summary}</div> : null}

            {!isUser && parsed?.code ? (
              <div className="code-shell">
                <div className="code-shell-header">
                  <span className="code-shell-label">{parsed.language || m.detectedLanguage || 'code'}</span>
                  <button className="code-copy-btn" type="button" onClick={handleCopy}>
                    {copied ? 'Copied' : 'Copy code'}
                  </button>
                </div>
                <div className="message-scroll code-scroll">
                  <pre className="message-pre">
                    <code>{parsed.code}</code>
                  </pre>
                </div>
              </div>
            ) : (
              <div className={`message-scroll ${!isUser ? 'plain-shell' : ''}`}>
                <pre className="message-pre">
                  <code>{m.content}</code>
                </pre>
              </div>
            )}

            {!isUser && m.warning ? <div className="bubble-warning">{m.warning}</div> : null}
          </>
        )}
      </div>
    </div>
  )
}

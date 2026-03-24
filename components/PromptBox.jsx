import { useState } from 'react'

export default function PromptBox({ onSubmit }) {
  const [text, setText] = useState('')

  function submit() {
    if (!text.trim()) return
    onSubmit(text.trim())
    setText('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <div className="prompt-wrap">
      <form
        className="prompt-card"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <textarea
          placeholder="Describe what you want to build. Include the language if you want something specific."
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          className="prompt-input"
        />

        <div className="prompt-actions">
          <div className="prompt-hint">Enter to send, Shift+Enter for a new line</div>

          <button className="send-btn" type="submit" aria-label="Send">
            Send
          </button>
        </div>
      </form>
    </div>
  )
}

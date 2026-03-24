import { useEffect, useRef } from 'react'
import Message from './Message'

export default function ChatContainer({ messages = [], onRemove }) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  return (
    <div className="chat-root">
      <div className="chat-list">
        {messages.map((m) => (
          <Message key={m.id} m={m} onRemove={onRemove} />
        ))}
        <div ref={endRef} />
      </div>
    </div>
  )
}

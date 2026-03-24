import { useEffect, useRef, useState } from 'react'
import PromptBox from '../../components/PromptBox'
import ChatContainer from '../../components/ChatContainer'
import Sidebar from '../../components/Sidebar'
import { deleteBrowserChat, getBrowserChat, listBrowserChats, saveBrowserChat } from '../lib/browserChatStore'

function createChatId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }

  return `chat-${Date.now()}`
}

export default function Home() {
  const [messages, setMessages] = useState([])
  const [chats, setChats] = useState([])
  const [activeChatId, setActiveChatId] = useState(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [chatStorageMode, setChatStorageMode] = useState('server')
  const sessionIdRef = useRef(null)
  const saveTimerRef = useRef(null)

  async function listPersistedChats() {
    if (chatStorageMode === 'browser') {
      return listBrowserChats()
    }

    try {
      const response = await fetch('/api/chats')
      if (!response.ok) {
        throw new Error('Failed to load chats.')
      }

      const data = await response.json()
      setChatStorageMode('server')
      return data.chats || []
    } catch {
      setChatStorageMode('browser')
      return listBrowserChats()
    }
  }

  async function getPersistedChat(chatId) {
    if (chatStorageMode === 'browser') {
      return getBrowserChat(chatId)
    }

    try {
      const response = await fetch(`/api/chats/${chatId}`)
      if (!response.ok) {
        throw new Error('Failed to load chat.')
      }

      const data = await response.json()
      setChatStorageMode('server')
      return data.chat || null
    } catch {
      setChatStorageMode('browser')
      return getBrowserChat(chatId)
    }
  }

  async function savePersistedChat(chatId, nextMessages) {
    if (!chatId) return null

    if (chatStorageMode === 'browser') {
      return saveBrowserChat(chatId, { messages: nextMessages })
    }

    try {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages })
      })

      if (!response.ok) {
        throw new Error('Failed to save chat.')
      }

      const data = await response.json()
      setChatStorageMode('server')
      return data.chat || null
    } catch {
      setChatStorageMode('browser')
      return saveBrowserChat(chatId, { messages: nextMessages })
    }
  }

  async function deletePersistedChat(chatId) {
    if (!chatId) return false

    if (chatStorageMode === 'browser') {
      return deleteBrowserChat(chatId)
    }

    try {
      const response = await fetch(`/api/chats/${chatId}`, { method: 'DELETE' })
      if (!response.ok) {
        throw new Error('Failed to delete chat.')
      }

      setChatStorageMode('server')
      return true
    } catch {
      setChatStorageMode('browser')
      return deleteBrowserChat(chatId)
    }
  }

  async function loadChats(forceSelect = false) {
    const nextChats = await listPersistedChats()
    setChats(nextChats)

    if ((forceSelect || !activeChatId) && nextChats.length > 0) {
      await handleSelectChat(nextChats[0].id)
    }
  }

  async function saveCurrentChat(chatId, nextMessages) {
    if (!chatId) return

    const savedChat = await savePersistedChat(chatId, nextMessages)
    if (!savedChat) return

    setChats((current) => {
      const withoutCurrent = current.filter((chat) => chat.id !== savedChat.id)
      return [savedChat, ...withoutCurrent]
    })
  }

  async function handleSelectChat(chatId) {
    const chat = await getPersistedChat(chatId)
    if (!chat) return

    setActiveChatId(chatId)
    setMessages(chat.messages || [])
    setIsSidebarOpen(false)
  }

  function handleNewChat() {
    setActiveChatId(null)
    setMessages([])
    setIsSidebarOpen(false)
  }

  async function handleDeleteChat(chatId) {
    const deleted = await deletePersistedChat(chatId)
    if (!deleted) return

    if (chatId === activeChatId) {
      setActiveChatId(null)
      setMessages([])
    }

    await loadChats(true).catch(() => null)
  }

  async function applyStreamResponse(response, assistId) {
    if (!response.body) {
      throw new Error('Streaming response body was missing.')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let accumulated = ''

    const processBuffer = () => {
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line) continue

        const payload = JSON.parse(line)

        if (payload.type === 'delta') {
          accumulated += payload.delta || ''
          setMessages((current) =>
            current.map((message) =>
              message.id === assistId
                ? {
                    ...message,
                    content: accumulated,
                    rawContent: accumulated,
                    status: 'streaming',
                    provider: 'llama.cpp'
                  }
                : message
            )
          )
        }

        if (payload.type === 'done') {
          const finalContent = payload.content || accumulated
          setMessages((current) =>
            current.map((message) =>
              message.id === assistId
                ? {
                    ...message,
                    content: finalContent,
                    rawContent: finalContent,
                    status: 'done',
                    provider: payload.provider || 'llama.cpp',
                    warning: '',
                    detectedLanguage: payload.language || ''
                  }
                : message
            )
          )
        }
      }
    }

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      processBuffer()
    }

    buffer += decoder.decode()
    processBuffer()
  }

  useEffect(() => {
    loadChats().catch(() => null)
  }, [])

  useEffect(() => {
    const sessionId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now())
    sessionIdRef.current = sessionId

    const postSession = (action, useBeacon = false) => {
      const payload = JSON.stringify({ action, sessionId })

      if (useBeacon && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' })
        navigator.sendBeacon('/api/local-ai/session', blob)
        return
      }

      fetch('/api/local-ai/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: useBeacon
      }).catch(() => null)
    }

    postSession('open')

    const heartbeat = window.setInterval(() => {
      postSession('heartbeat')
    }, 20000)

    const handleBeforeUnload = () => {
      postSession('close', true)
    }

    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      window.clearInterval(heartbeat)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      postSession('close', true)
    }
  }, [])

  useEffect(() => {
    if (!activeChatId) return

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
    }

    saveTimerRef.current = setTimeout(() => {
      saveCurrentChat(activeChatId, messages).catch(() => null)
    }, 300)

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current)
      }
    }
  }, [activeChatId, messages])

  function removeMessage(id) {
    setMessages((current) => current.filter((message) => message.id !== id))
  }

  async function handleSubmit(prompt) {
    if (!prompt) return

    const chatId = activeChatId || createChatId()
    if (!activeChatId) {
      setActiveChatId(chatId)
      setChats((current) => [{ id: chatId, title: prompt.slice(0, 60), updatedAt: Date.now(), createdAt: Date.now() }, ...current])
    }

    const userId = Date.now().toString() + '-u'
    const history = messages
      .filter((message) => message.status !== 'loading' && message.content)
      .map((message) => ({
        role: message.role,
        content: message.rawContent || message.content
      }))

    setMessages((current) => [...current, { id: userId, role: 'user', content: prompt }])

    const assistId = Date.now().toString() + '-a'
    setMessages((current) => [...current, { id: assistId, role: 'assistant', content: '', status: 'loading' }])

    try {
      const response = await fetch('/api/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, history })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Request failed')
      }

      const responseType = response.headers.get('content-type') || ''
      if (responseType.includes('application/x-ndjson')) {
        await applyStreamResponse(response, assistId)
        return
      }

      const data = await response.json()

      setMessages((current) =>
        current.map((message) =>
          message.id === assistId
            ? {
                ...message,
                content: data.content || '',
                rawContent: data.content || '',
                status: 'done',
                provider: data.provider || null,
                warning: data.warning || '',
                detectedLanguage: data.language || ''
              }
            : message
        )
      )
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Request failed. Please try again with the local server running.'
      const displayMessage = /failed to fetch|networkerror|load failed/i.test(errorMessage)
        ? 'AI backend unavailable. This static site can still save chat history in your browser, but live responses need the Next.js server or another hosted API backend.'
        : `Error: ${errorMessage}`

      setMessages((current) =>
        current.map((message) =>
          message.id === assistId ? { ...message, content: displayMessage, status: 'error' } : message
        )
      )
    }
  }

  return (
    <div className="page-shell">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
      />

      <div className="page-root dark">
        {isSidebarOpen ? (
          <button
            className="sidebar-overlay"
            type="button"
            aria-label="Close chat sidebar"
            onClick={() => setIsSidebarOpen(false)}
          />
        ) : null}

        <main className="hero hero-layout">
          <div className="hero-header">
            <button className="mobile-sidebar-btn" type="button" onClick={() => setIsSidebarOpen((value) => !value)}>
              Chats
            </button>
            <h1 className="title">Make your words mean something...</h1>
          </div>

          <div className={`mobile-sidebar-drawer ${isSidebarOpen ? 'open' : ''}`}>
            <Sidebar
              chats={chats}
              activeChatId={activeChatId}
              onNewChat={handleNewChat}
              onSelectChat={handleSelectChat}
              onDeleteChat={handleDeleteChat}
            />
          </div>

          <div className="chat-main">
            <ChatContainer messages={messages} onRemove={removeMessage} />
            <PromptBox onSubmit={handleSubmit} />
          </div>
        </main>
      </div>
    </div>
  )
}

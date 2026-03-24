const CHAT_INDEX_KEY = 'ai-code-prompt:chat-index'
const CHAT_PREFIX = 'ai-code-prompt:chat:'

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function readJson(key, fallback) {
  if (!canUseStorage()) return fallback

  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  if (!canUseStorage()) return

  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota and private-mode write failures.
  }
}

function chatStorageKey(chatId) {
  return `${CHAT_PREFIX}${chatId}`
}

function normalizeMessages(messages = []) {
  return messages
    .filter((message) => message && message.id && message.role && typeof message.content === 'string')
    .map((message) => ({
      id: String(message.id),
      role: message.role,
      content: message.content,
      rawContent: typeof message.rawContent === 'string' ? message.rawContent : message.content,
      status: message.status || 'done',
      provider: message.provider || null,
      warning: message.warning || '',
      detectedLanguage: message.detectedLanguage || ''
    }))
}

function deriveTitleFromMessages(messages = []) {
  const firstUserMessage = messages.find((message) => message.role === 'user' && message.content.trim())
  if (!firstUserMessage) return 'New chat'

  const title = firstUserMessage.content.replace(/\s+/g, ' ').trim()
  return title.length > 60 ? `${title.slice(0, 57)}...` : title
}

function listBrowserChats() {
  const chatIds = readJson(CHAT_INDEX_KEY, [])

  return chatIds
    .map((chatId) => getBrowserChat(chatId))
    .filter(Boolean)
    .map((chat) => ({
      id: chat.id,
      title: chat.title,
      updatedAt: chat.updatedAt,
      createdAt: chat.createdAt
    }))
    .sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt))
}

function getBrowserChat(chatId) {
  const chat = readJson(chatStorageKey(chatId), null)
  if (!chat) return null

  return {
    id: chat.id,
    title: chat.title || deriveTitleFromMessages(chat.messages || []),
    createdAt: chat.createdAt || chat.updatedAt || Date.now(),
    updatedAt: chat.updatedAt || Date.now(),
    messages: normalizeMessages(chat.messages || [])
  }
}

function saveBrowserChat(chatId, payload = {}) {
  const existing = getBrowserChat(chatId)
  const now = Date.now()
  const messages = normalizeMessages(payload.messages || existing?.messages || [])
  const title = (payload.title || existing?.title || deriveTitleFromMessages(messages)).trim() || 'New chat'

  const chat = {
    id: chatId,
    title,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    messages
  }

  writeJson(chatStorageKey(chatId), chat)

  const currentIndex = readJson(CHAT_INDEX_KEY, [])
  const nextIndex = [chatId, ...currentIndex.filter((value) => value !== chatId)]
  writeJson(CHAT_INDEX_KEY, nextIndex)

  return chat
}

function deleteBrowserChat(chatId) {
  if (!canUseStorage()) return false

  try {
    window.localStorage.removeItem(chatStorageKey(chatId))
  } catch {
    return false
  }

  const currentIndex = readJson(CHAT_INDEX_KEY, [])
  writeJson(
    CHAT_INDEX_KEY,
    currentIndex.filter((value) => value !== chatId)
  )

  return true
}

export { deleteBrowserChat, getBrowserChat, listBrowserChats, saveBrowserChat }

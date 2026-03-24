import fs from 'fs'
import path from 'path'

const CHAT_HISTORY_DIR = path.join(process.cwd(), 'Past History Chats')

function ensureChatHistoryDir() {
  fs.mkdirSync(CHAT_HISTORY_DIR, { recursive: true })
}

function chatFilePath(chatId) {
  return path.join(CHAT_HISTORY_DIR, `${chatId}.json`)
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

function listChats() {
  ensureChatHistoryDir()

  return fs
    .readdirSync(CHAT_HISTORY_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const fullPath = path.join(CHAT_HISTORY_DIR, file)
      const raw = fs.readFileSync(fullPath, 'utf8')
      const parsed = JSON.parse(raw)

      return {
        id: parsed.id,
        title: parsed.title || 'New chat',
        updatedAt: parsed.updatedAt || parsed.createdAt || 0,
        createdAt: parsed.createdAt || parsed.updatedAt || 0
      }
    })
    .sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt))
}

function getChat(chatId) {
  ensureChatHistoryDir()
  const fullPath = chatFilePath(chatId)

  if (!fs.existsSync(fullPath)) return null

  const raw = fs.readFileSync(fullPath, 'utf8')
  const parsed = JSON.parse(raw)

  return {
    id: parsed.id,
    title: parsed.title || deriveTitleFromMessages(parsed.messages || []),
    createdAt: parsed.createdAt || parsed.updatedAt || Date.now(),
    updatedAt: parsed.updatedAt || Date.now(),
    messages: normalizeMessages(parsed.messages || [])
  }
}

function saveChat(chatId, payload = {}) {
  ensureChatHistoryDir()

  const existing = getChat(chatId)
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

  fs.writeFileSync(chatFilePath(chatId), JSON.stringify(chat, null, 2))
  return chat
}

function deleteChat(chatId) {
  ensureChatHistoryDir()
  const fullPath = chatFilePath(chatId)

  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath)
    return true
  }

  return false
}

export { CHAT_HISTORY_DIR, deleteChat, getChat, listChats, saveChat }

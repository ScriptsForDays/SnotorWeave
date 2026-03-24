import { deleteChat, getChat, saveChat } from '../../../server/chatStore'

function parseBody(body) {
  if (!body) return {}
  if (typeof body === 'object') return body

  try {
    return JSON.parse(body)
  } catch {
    return {}
  }
}

export default function handler(req, res) {
  const { chatId } = req.query

  if (!chatId || Array.isArray(chatId)) {
    return res.status(400).json({ error: 'Invalid chat id.' })
  }

  if (req.method === 'GET') {
    const chat = getChat(chatId)
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found.' })
    }

    return res.status(200).json({ chat })
  }

  if (req.method === 'PUT') {
    const body = parseBody(req.body)
    const chat = saveChat(chatId, body)
    return res.status(200).json({ chat })
  }

  if (req.method === 'DELETE') {
    const deleted = deleteChat(chatId)
    return res.status(deleted ? 200 : 404).json({ ok: deleted })
  }

  return res.status(405).end()
}

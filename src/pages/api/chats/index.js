import { listChats, saveChat } from '../../../server/chatStore'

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
  if (req.method === 'GET') {
    return res.status(200).json({ chats: listChats() })
  }

  if (req.method === 'POST') {
    const body = parseBody(req.body)

    if (!body.id) {
      return res.status(400).json({ error: 'Chat id is required.' })
    }

    const chat = saveChat(body.id, body)
    return res.status(200).json({ chat })
  }

  return res.status(405).end()
}

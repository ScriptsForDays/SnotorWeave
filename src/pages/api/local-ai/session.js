import {
  closeSession,
  ensureLocalAiRunning,
  getLocalAiStatus,
  hasInstalledLocalAi,
  heartbeatSession,
  openSession
} from '../../../server/localAiManager'

function parseBody(body) {
  if (!body) return {}
  if (typeof body === 'object') return body

  try {
    return JSON.parse(body)
  } catch {
    return {}
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).end()
  }

  const body = parseBody(req.body)
  const sessionId = body.sessionId
  const action = body.action || 'heartbeat'

  if (!hasInstalledLocalAi()) {
    return res.status(200).json({
      ok: false,
      installed: false,
      status: getLocalAiStatus()
    })
  }

  if (action === 'open') {
    openSession(sessionId)
    ensureLocalAiRunning().catch(() => null)
  } else if (action === 'heartbeat') {
    heartbeatSession(sessionId)
  } else if (action === 'close') {
    closeSession(sessionId)
  }

  return res.status(200).json({
    ok: true,
    installed: true,
    status: getLocalAiStatus()
  })
}

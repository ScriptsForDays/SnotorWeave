import fs from 'fs'
import path from 'path'
import { spawn, spawnSync } from 'child_process'

const LOCAL_AI_ROOT = path.join(process.cwd(), 'local-ai')
const BIN_PATH = path.join(LOCAL_AI_ROOT, 'bin', 'llama-server.exe')
const MODEL_PATH = path.join(LOCAL_AI_ROOT, 'models', 'qwen2.5-coder-7b-instruct-q4_k_m.gguf')
const LOG_DIR = path.join(LOCAL_AI_ROOT, 'logs')
const RUNTIME_DIR = path.join(LOCAL_AI_ROOT, 'runtime')
const SESSIONS_DIR = path.join(RUNTIME_DIR, 'sessions')
const PID_FILE = path.join(RUNTIME_DIR, 'llama-server.pid')
const STDOUT_LOG = path.join(LOG_DIR, 'llama-server.out.log')
const STDERR_LOG = path.join(LOG_DIR, 'llama-server.err.log')
const LOCAL_AI_PORT = Number(process.env.LOCAL_AI_PORT || '11435')
const LOCAL_AI_BASE_URL = process.env.LOCAL_AI_BASE_URL || `http://127.0.0.1:${LOCAL_AI_PORT}`
const SESSION_TTL_MS = 45000
const START_TIMEOUT_MS = 120000
const LOCAL_AI_CONTEXT_SIZE = Number(process.env.LOCAL_AI_CONTEXT_SIZE || '4096')
const LOCAL_AI_PARALLEL = Number(process.env.LOCAL_AI_PARALLEL || '1')
const LOCAL_AI_BATCH = Number(process.env.LOCAL_AI_BATCH || '256')
const LOCAL_AI_UBATCH = Number(process.env.LOCAL_AI_UBATCH || '256')

function getState() {
  if (!globalThis.__workspaceLocalAiState) {
    globalThis.__workspaceLocalAiState = {
      child: null,
      startingPromise: null
    }
  }

  return globalThis.__workspaceLocalAiState
}

function ensureRuntimeDirs() {
  fs.mkdirSync(LOG_DIR, { recursive: true })
  fs.mkdirSync(SESSIONS_DIR, { recursive: true })
}

function hasInstalledLocalAi() {
  return fs.existsSync(BIN_PATH) && fs.existsSync(MODEL_PATH)
}

function sessionFilePath(sessionId) {
  return path.join(SESSIONS_DIR, `${sessionId}.json`)
}

function writeSession(sessionId) {
  if (!sessionId) return
  ensureRuntimeDirs()
  fs.writeFileSync(sessionFilePath(sessionId), JSON.stringify({ sessionId, updatedAt: Date.now() }))
}

function removeSession(sessionId) {
  if (!sessionId) return
  const filePath = sessionFilePath(sessionId)
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
  }
}

function listActiveSessions() {
  ensureRuntimeDirs()
  const now = Date.now()
  const files = fs.readdirSync(SESSIONS_DIR)
  const activeSessions = []

  for (const file of files) {
    const filePath = path.join(SESSIONS_DIR, file)

    try {
      const raw = fs.readFileSync(filePath, 'utf8')
      const data = JSON.parse(raw)

      if (now - Number(data.updatedAt || 0) > SESSION_TTL_MS) {
        fs.unlinkSync(filePath)
        continue
      }

      activeSessions.push(data.sessionId)
    } catch {
      fs.unlinkSync(filePath)
    }
  }

  return activeSessions
}

function writePidFile(pid) {
  ensureRuntimeDirs()
  fs.writeFileSync(PID_FILE, String(pid))
}

function readPidFile() {
  if (!fs.existsSync(PID_FILE)) return null

  const value = fs.readFileSync(PID_FILE, 'utf8').trim()
  const pid = Number(value)
  return Number.isFinite(pid) ? pid : null
}

function clearPidFile() {
  if (fs.existsSync(PID_FILE)) {
    fs.unlinkSync(PID_FILE)
  }
}

function isPidRunning(pid) {
  if (!pid) return false

  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function isHealthy() {
  try {
    const response = await fetch(`${LOCAL_AI_BASE_URL}/health`)
    return response.ok
  } catch {
    return false
  }
}

function killPid(pid) {
  if (!pid) return

  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    return
  }

  process.kill(pid, 'SIGTERM')
}

function stopLocalAiProcess() {
  const state = getState()
  const pid = state.child?.pid || readPidFile()

  if (pid) {
    killPid(pid)
  }

  state.child = null
  clearPidFile()
}

async function waitForHealthy(timeoutMs = START_TIMEOUT_MS) {
  const startedAt = Date.now()

  while (Date.now() - startedAt < timeoutMs) {
    if (await isHealthy()) return
    await new Promise((resolve) => setTimeout(resolve, 1500))
  }

  throw new Error('Workspace AI did not become ready in time.')
}

async function spawnLocalAiProcess() {
  if (!hasInstalledLocalAi()) {
    throw new Error('Workspace AI files are missing from local-ai/.')
  }

  ensureRuntimeDirs()

  const stdoutFd = fs.openSync(STDOUT_LOG, 'a')
  const stderrFd = fs.openSync(STDERR_LOG, 'a')

  const child = spawn(
    BIN_PATH,
    [
      '-m',
      MODEL_PATH,
      '--host',
      '127.0.0.1',
      '--port',
      String(LOCAL_AI_PORT),
      '-c',
      String(LOCAL_AI_CONTEXT_SIZE),
      '-np',
      String(LOCAL_AI_PARALLEL),
      '-b',
      String(LOCAL_AI_BATCH),
      '-ub',
      String(LOCAL_AI_UBATCH),
      '-n',
      '512',
      '--no-warmup',
      '-ngl',
      '0'
    ],
    {
      cwd: LOCAL_AI_ROOT,
      windowsHide: true,
      stdio: ['ignore', stdoutFd, stderrFd]
    }
  )

  writePidFile(child.pid)

  child.once('exit', () => {
    const state = getState()
    if (state.child?.pid === child.pid) {
      state.child = null
    }
    clearPidFile()
  })

  getState().child = child
  await waitForHealthy()
}

async function ensureLocalAiRunning() {
  const state = getState()
  listActiveSessions()

  if (await isHealthy()) {
    return { ready: true, source: 'existing' }
  }

  const existingPid = readPidFile()
  if (existingPid && isPidRunning(existingPid)) {
    await waitForHealthy()
    return { ready: true, source: 'pid-file' }
  }

  if (state.startingPromise) {
    await state.startingPromise
    return { ready: true, source: 'shared-startup' }
  }

  state.startingPromise = (async () => {
    await spawnLocalAiProcess()
  })()

  try {
    await state.startingPromise
    return { ready: true, source: 'spawned' }
  } finally {
    state.startingPromise = null
  }
}

function openSession(sessionId) {
  writeSession(sessionId)
}

function heartbeatSession(sessionId) {
  writeSession(sessionId)
}

function closeSession(sessionId) {
  removeSession(sessionId)

  if (listActiveSessions().length === 0) {
    stopLocalAiProcess()
  }
}

function getLocalAiStatus() {
  const activeSessions = listActiveSessions()
  const pid = readPidFile()

  if (pid && !isPidRunning(pid)) {
    clearPidFile()
  }

  return {
    installed: hasInstalledLocalAi(),
    running: Boolean(pid && isPidRunning(pid)),
    port: LOCAL_AI_PORT,
    activeSessions: activeSessions.length,
    baseUrl: LOCAL_AI_BASE_URL
  }
}

export {
  LOCAL_AI_BASE_URL,
  closeSession,
  ensureLocalAiRunning,
  getLocalAiStatus,
  hasInstalledLocalAi,
  heartbeatSession,
  openSession,
  stopLocalAiProcess
}

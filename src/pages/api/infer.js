import { ensureLocalAiRunning, hasInstalledLocalAi } from '../../server/localAiManager'

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434'
const LOCAL_AI_BASE_URL = process.env.LOCAL_AI_BASE_URL || 'http://127.0.0.1:11435'
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5-coder:14b'
const HF_API_KEY = process.env.HF_API_KEY
const HF_MODEL = process.env.HF_MODEL || 'bigcode/starcoder'
const MAX_HISTORY_MESSAGES = 6
const MAX_MESSAGE_CHARS = 1200

function cleanHistory(history = []) {
  return history
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant') && message.content)
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) => ({
      role: message.role,
      content: String(message.content).slice(-MAX_MESSAGE_CHARS)
    }))
}

function getSystemPrompt() {
  return [
    'You are a senior coding assistant that writes production-ready code and explanations.',
    'Follow these rules:',
    '- Stay consistent with the current conversation and continue the same task unless the user changes direction.',
    '- Focus on the user request exactly.',
    '- Keep explanations concise and useful.',
    '- Infer the correct language, framework, and runtime from the user request.',
    '- Use the requested ecosystem, including Roblox APIs for Luau requests.',
    '- Do not return placeholder hello-world code unless the user explicitly asked for it.',
    '- Include comments only when they genuinely help explain a non-obvious section.',
    '- When the request is ambiguous, make the most likely technical choice and continue.',
    '- If you provide code, put all code inside a single fenced code block with the language tag.',
    '- Keep text outside the code block so the code block contains only copyable final code.',
    '- If the user asks for changes to previous code, update that same solution rather than starting over.',
    '- Prefer a direct final answer over long preambles.',
    '- Avoid adding extra alternative versions unless the user asks for options.',
    '',
    'When code is requested, use this shape:',
    'A short explanation paragraph.',
    'Then one fenced code block with only the final code.',
    'Do not put notes after the code block unless absolutely necessary.'
  ].join('\n')
}

function normalizeGeneratedText(body) {
  if (Array.isArray(body)) {
    return body
      .map((item) => {
        if (typeof item === 'string') return item
        if (item?.generated_text) return item.generated_text
        return JSON.stringify(item)
      })
      .join('\n')
      .trim()
  }

  if (typeof body === 'string') return body.trim()
  if (body?.response) return body.response.trim()
  if (body?.generated_text) return body.generated_text.trim()
  if (body?.message?.content) return body.message.content.trim()

  return JSON.stringify(body)
}

function extractRequestedNumber(prompt, pattern, fallback) {
  const match = prompt.match(pattern)
  if (!match) return fallback

  const value = Number(match[1])
  return Number.isFinite(value) ? value : fallback
}

function generateRobloxWalkSpeed(prompt) {
  const walkSpeed = extractRequestedNumber(prompt, /walk\s*speed[^0-9]*(\d+)/i, 32)

  return [
    'local Players = game:GetService("Players")',
    '',
    'local player = Players.LocalPlayer',
    `local TARGET_WALK_SPEED = ${walkSpeed}`,
    '',
    'local function applyWalkSpeed(character)',
    '    local humanoid = character:WaitForChild("Humanoid")',
    '    humanoid.WalkSpeed = TARGET_WALK_SPEED',
    'end',
    '',
    'if player.Character then',
    '    applyWalkSpeed(player.Character)',
    'end',
    '',
    'player.CharacterAdded:Connect(applyWalkSpeed)'
  ].join('\n')
}

function inferLanguage(prompt) {
  const text = (prompt || '').toLowerCase()

  if (text.includes('luau') || text.includes('roblox')) return 'luau'
  if (text.includes('lua')) return 'lua'
  if (text.includes('python')) return 'python'
  if (text.includes('javascript') || text.includes('node.js') || text.includes('nodejs') || /\bjs\b/.test(text)) return 'javascript'
  if (text.includes('typescript')) return 'typescript'
  if (text.includes('react')) return 'javascript'
  if (text.includes('html')) return 'html'
  if (text.includes('css')) return 'css'
  if (text.includes('sql')) return 'sql'

  return 'code'
}

function generateOfflineResponse(prompt) {
  const normalizedPrompt = (prompt || '').toLowerCase()
  const lang = inferLanguage(prompt)
  const asksForWalkSpeed = /walk\s*speed/i.test(prompt || '') || normalizedPrompt.includes('walkspeed')

  if ((lang === 'luau' || lang === 'lua') && asksForWalkSpeed) {
    return {
      content: generateRobloxWalkSpeed(prompt),
      language: 'luau'
    }
  }

  if ((lang === 'luau' || lang === 'lua') && normalizedPrompt.includes('roblox')) {
    return {
      content: [
        'local Players = game:GetService("Players")',
        '',
        'local player = Players.LocalPlayer',
        '',
        'if player.Character then',
        '    print("Character loaded:", player.Character.Name)',
        'end'
      ].join('\n'),
      language: 'luau'
    }
  }

  const templates = {
    python: [
      '# Offline fallback response',
      '# Start a local Ollama model for richer generation.',
      '',
      'def main():',
      `    prompt = ${JSON.stringify(prompt || '')}`,
      '    print(prompt)',
      '',
      'if __name__ == "__main__":',
      '    main()'
    ].join('\n'),
    html: [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <meta charset="utf-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
      '    <title>Generated Page</title>',
      '  </head>',
      '  <body>',
      `    <pre>${(prompt || '').replace(/[<>&]/g, '')}</pre>`,
      '  </body>',
      '</html>'
    ].join('\n'),
    js: [
      '// Offline fallback response',
      `const request = ${JSON.stringify(prompt || '')};`,
      'console.log(request);'
    ].join('\n')
  }

  return {
    content:
      templates[lang] ||
      [
        'No live model is configured right now.',
        'Run a local Ollama model for unlimited local usage, or add a Hugging Face key for cloud inference.',
        '',
        `Prompt: ${prompt || ''}`
      ].join('\n'),
    language: lang
  }
}

function buildPrompt(prompt, history = []) {
  const historyText = cleanHistory(history)
    .map((message) => `${message.role === 'assistant' ? 'Assistant' : 'User'}: ${message.content}`)
    .join('\n\n')

  return [getSystemPrompt(), historyText ? `Conversation so far:\n${historyText}` : '', `User request:\n${prompt}`]
    .filter(Boolean)
    .join('\n\n')
}

function buildMessages(prompt, history = []) {
  return [
    {
      role: 'system',
      content: getSystemPrompt()
    },
    ...cleanHistory(history),
    {
      role: 'user',
      content: prompt
    }
  ]
}

async function inferWithOllama(prompt, history) {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt: buildPrompt(prompt, history),
      stream: false,
      options: {
        temperature: 0.2,
        num_predict: 320
      }
    })
  })

  if (!response.ok) {
    throw new Error(`Ollama request failed with ${response.status}`)
  }

  return normalizeGeneratedText(await response.json())
}

function getStreamDelta(payload) {
  return payload?.choices?.[0]?.delta?.content || ''
}

function writeStreamEvent(res, payload) {
  res.write(`${JSON.stringify(payload)}\n`)
}

async function inferWithLlamaServer(prompt, history) {
  const response = await fetch(`${LOCAL_AI_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: buildMessages(prompt, history),
      temperature: 0.2,
      max_tokens: 320
    })
  })

  if (!response.ok) {
    throw new Error(`llama.cpp request failed with ${response.status}`)
  }

  const body = await response.json()
  return normalizeGeneratedText(body?.choices?.[0]?.message?.content || body)
}

async function streamLlamaServerResponse(prompt, history, inferredLanguage, res) {
  await ensureLocalAiRunning()

  const upstreamResponse = await fetch(`${LOCAL_AI_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: buildMessages(prompt, history),
      temperature: 0.2,
      max_tokens: 320,
      stream: true
    })
  })

  if (!upstreamResponse.ok) {
    throw new Error(`llama.cpp request failed with ${upstreamResponse.status}`)
  }

  if (!upstreamResponse.body) {
    throw new Error('llama.cpp did not return a stream body.')
  }

  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  })

  const reader = upstreamResponse.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''

  const processBuffer = () => {
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith('data:')) continue

      const payload = line.slice(5).trim()
      if (!payload || payload === '[DONE]') continue

      try {
        const parsed = JSON.parse(payload)
        const delta = getStreamDelta(parsed)

        if (delta) {
          content += delta
          writeStreamEvent(res, { type: 'delta', delta })
        }
      } catch {
        // Ignore malformed stream lines and continue reading.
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

  writeStreamEvent(res, {
    type: 'done',
    content,
    language: inferredLanguage,
    provider: 'llama.cpp',
    isCode: true
  })
  res.end()
}

async function inferWithHuggingFace(prompt, history) {
  const response = await fetch(`https://api-inference.huggingface.co/models/${HF_MODEL}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${HF_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      inputs: buildPrompt(prompt, history),
      parameters: {
        max_new_tokens: 320,
        temperature: 0.2,
        return_full_text: false
      }
    })
  })

  if (!response.ok) {
    const details = await response.text()
    throw new Error(details || `Hugging Face request failed with ${response.status}`)
  }

  return normalizeGeneratedText(await response.json())
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { prompt, history = [] } = req.body || {}
  const inferredLanguage = inferLanguage(prompt)

  if (!prompt || !String(prompt).trim()) {
    return res.status(400).json({ error: 'Prompt is required.' })
  }

  if (hasInstalledLocalAi()) {
    try {
      await streamLlamaServerResponse(prompt, history, inferredLanguage, res)
      return
    } catch (error) {
      // Fall through to non-streaming providers if the local stream path fails.
    }
  }

  const providers = [
    {
      name: 'ollama',
      enabled: true,
      run: () => inferWithOllama(prompt, history)
    },
    {
      name: 'huggingface',
      enabled: Boolean(HF_API_KEY),
      run: () => inferWithHuggingFace(prompt, history)
    }
  ]

  const errors = []

  if (hasInstalledLocalAi()) {
    errors.push('llama.cpp: streaming path failed')
  }

  for (const provider of providers) {
    if (!provider.enabled) continue

    try {
      const content = await provider.run()
      if (content) {
        return res.status(200).json({
          id: Date.now().toString(),
          content,
          language: inferredLanguage,
          isCode: true,
          provider: provider.name
        })
      }
    } catch (error) {
      errors.push(`${provider.name}: ${error.message}`)
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 250))

  const offline = generateOfflineResponse(prompt)

  return res.status(200).json({
    id: Date.now().toString(),
    content: offline.content,
    language: offline.language,
    isCode: true,
    provider: 'offline',
    warning:
      errors.length > 0
        ? hasInstalledLocalAi()
          ? 'Using the offline fallback right now. The workspace AI could not answer this request.'
          : `Using the offline fallback right now. Install Ollama and pull ${OLLAMA_MODEL} for stronger local coding output.`
        : hasInstalledLocalAi()
          ? 'Live providers unavailable. The workspace AI is not ready yet.'
          : `Live providers unavailable. Install Ollama and pull ${OLLAMA_MODEL} for stronger local coding output.`
  })
}

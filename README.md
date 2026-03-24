# AI Code Prompt

A local-first coding chat app built with Next.js.

It is designed to:

- run locally without requiring end users to paste API keys
- generate code across multiple languages
- keep recent chat context so follow-up prompts stay on topic
- show explanation text separately from the copyable code block

## Features

- `Enter` to send, `Shift+Enter` for a new line
- automatic language inference from the prompt
- copy button inside code responses
- local workspace AI support with `llama.cpp`
- optional Ollama support
- optional Hugging Face fallback
- browser-saved chat history fallback for static hosting
- responsive sidebar and chat layout for desktop, tablet, and mobile

## Prerequisites

- Node.js 18+ recommended
- npm
- Windows is the primary setup target for the included `local-ai` scripts

## Run Locally

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

3. Copy the example environment file:

```bash
copy .env.example .env
```

4. Start the app:

```bash
npm run dev
```

5. Open:

```text
http://localhost:3000
```

When you run the full Next.js app locally, the server APIs are available for:

- AI inference via `/api/infer`
- local AI session lifecycle management
- filesystem-backed chat saves in `Past History Chats/`

## Local AI Options

The app supports three backend options, in this order:

1. workspace-local `llama.cpp`
2. Ollama
3. Hugging Face

If no live provider is available, the app falls back to a small offline rules-based response path.

### Option 1: Workspace-local `llama.cpp`

This project can use a local model stored in the `local-ai/` folder.

When configured:

- opening the site starts the local AI automatically
- closing the site stops it automatically when no sessions remain

Expected runtime files:

- `local-ai/bin/llama-server.exe`
- `local-ai/models/qwen2.5-coder-7b-instruct-q4_k_m.gguf`

If those files are already present, just run:

```bash
npm run dev
```

The app will manage the local AI for you.

Optional manual control:

```bash
npm run ai:start
npm run ai:stop
```

### Option 2: Ollama

If you prefer Ollama:

1. Install Ollama: https://ollama.com/download
2. Pull a coding model:

```bash
ollama pull qwen2.5-coder:14b
```

3. Start Ollama
4. Run this app with `npm run dev`

If the 14B model is too heavy for your machine, try:

```bash
ollama pull qwen2.5-coder:7b
```

### Option 3: Hugging Face

You can also use a Hugging Face inference token.

1. Create a token: https://huggingface.co/settings/tokens
2. Add it to `.env`:

```env
HF_API_KEY=your_token_here
```

3. Optionally set a model:

```env
HF_MODEL=bigcode/starcoder
```

## Environment Variables

The defaults are documented in `.env.example`.

Common ones:

```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5-coder:14b

LOCAL_AI_BASE_URL=http://127.0.0.1:11435
LOCAL_AI_PORT=11435
LOCAL_AI_CONTEXT_SIZE=4096
LOCAL_AI_PARALLEL=1
LOCAL_AI_BATCH=256
LOCAL_AI_UBATCH=256

HF_API_KEY=
HF_MODEL=bigcode/starcoder
```

## How It Works

- The frontend sends your prompt to `/api/infer`
- Recent chat history is included so the model can stay on the same task
- If the response includes a fenced code block, the UI separates explanation text from the code box
- The code box has its own copy button so you can copy only the code
- If server chat APIs are unavailable, the app falls back to browser storage so chat history can still persist between visits on the same device/browser

## GitHub Pages

This project can be exported as a static site for GitHub Pages.

Important:

- GitHub Pages does not run Next.js API routes
- chat history still persists in the browser with `localStorage`
- AI generation will not work on GitHub Pages by itself unless you connect the frontend to a separate hosted backend

### Build for GitHub Pages

1. If you are deploying to a project site such as `https://username.github.io/repo-name`, set a base path:

```powershell
$env:NEXT_PUBLIC_BASE_PATH="/repo-name"
```

2. Build the static export:

```bash
npm run build:github
```

3. Deploy the generated `out/` folder to GitHub Pages.

If you are deploying to a user site such as `https://username.github.io`, you can usually skip the `NEXT_PUBLIC_BASE_PATH` step.

## Development Notes

- `npm run dev` starts the Next.js development server
- `npm run build` creates a production build
- `npm run build:github` creates a static export in `out/` for GitHub Pages
- `npm run start` runs the production server

## Public Release Checklist

- keep `.env` out of the repo
- do not commit `local-ai/logs/` or generated chat JSON files
- do not commit personal test chats from `Past History Chats/`
- review screenshots, sample prompts, and README text before publishing

## Troubleshooting

### The AI is using the offline fallback

That usually means no live AI backend is available.

Check one of these:

- `local-ai/` contains the required `llama.cpp` runtime and GGUF model
- Ollama is installed and running
- `HF_API_KEY` is set correctly

### The first response is slow

Local models on CPU can still be slow, especially larger ones.

Things that help:

- use the included workspace-local settings
- use a smaller model
- use Ollama with a lighter model if your machine struggles

### The app does not start on port 3000

Another process may already be using that port.

You can run Next on a different port:

```bash
npm run dev -- -p 3001
```

### Chat history works locally but not across different devices

On GitHub Pages, chat history is saved in the browser on that device only.

If you want synced history across devices, you would need a real backend or database.

## Prompt Tips

- Be specific about the task you want
- Mention the language if you want a specific one
- Ask follow-up edits naturally, for example:
  `change that script to use Luau and add comments`

## License
This project is released under the MIT License.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

By using, distributing, or modifying this project you acknowledge that the
maintainer(s) are not responsible for any misuse, unlawful activity, damage,
or loss that may result from the deployment or use of the software. Individuals
and organizations adopting this software assume full responsibility for ensuring
compliance with applicable laws and for any consequences that arise from its
use.

# Workspace Local AI

This folder is for a project-local coding model and runtime.

Expected layout

- `bin/llama-server.exe`
- `models/qwen2.5-coder-7b-instruct-q4_k_m.gguf`
- `logs/`
- `runtime/llama-server.pid`

Usage

1. Start the app with `npm run dev`
2. Open the site normally
3. The website will start the workspace AI automatically when needed
4. Closing the site will let it shut down automatically after the session ends

Performance defaults

- `4096` context window for lower latency
- `1` parallel slot because this site is single-user
- lighter batch settings for snappier local replies

Optional manual control

- `npm run ai:start`
- `npm run ai:stop`

The app will call the local server at `http://127.0.0.1:11435/v1/chat/completions`.

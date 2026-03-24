const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

for (const directory of ['.next', 'out']) {
  fs.rmSync(path.join(process.cwd(), directory), { recursive: true, force: true })
}

const env = {
  ...process.env,
  STATIC_EXPORT: 'true'
}

const result = spawnSync('npx', ['next', 'build'], {
  stdio: 'inherit',
  shell: true,
  env
})

process.exit(result.status ?? 1)

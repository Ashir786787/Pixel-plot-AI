/**
 * Development launcher for PixelPilot AI.
 *
 * `npm run dev` from the repository root starts the FastAPI backend and the
 * Vite dev server together. Use `npm run dev:backend` or `npm run dev:frontend`
 * to run one side only. No extra npm dependencies are required.
 */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const isWindows = process.platform === 'win32'
const python = join(
  root,
  'backend',
  '.venv',
  ...(isWindows ? ['Scripts', 'python.exe'] : ['bin', 'python']),
)
const frontendModules = join(root, 'frontend', 'node_modules')

const runBackend = !process.argv.includes('--frontend-only')
const runFrontend = !process.argv.includes('--backend-only')

if (runBackend && !existsSync(python)) {
  console.error(
    `Backend virtualenv not found at ${python}\n` +
      'Create it from backend/ with: python -m venv .venv && ' +
      '.venv\\Scripts\\python.exe -m pip install -r requirements.txt',
  )
  process.exit(1)
}

if (runFrontend && !existsSync(frontendModules)) {
  console.error(
    `Frontend dependencies not found at ${frontendModules}\n` +
      'Install them from frontend/ with: npm install',
  )
  process.exit(1)
}

/** @type {import('node:child_process').ChildProcess[]} */
const children = []
let stopping = false

function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode !== null) continue
    if (isWindows) {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
    } else {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), isWindows ? 1500 : 300)
}

process.on('SIGINT', () => {
  console.log('\nStopping PixelPilot AI...')
  stop(0)
})
process.on('SIGTERM', () => stop(0))

function start(label, command, args, options = {}) {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options })
  child.on('error', (error) => {
    console.error(`${label} failed to start: ${error.message}`)
    stop(1)
  })
  child.on('exit', (code) => {
    if (stopping) return
    console.log(`\n${label} exited (code ${code ?? 'unknown'}). Stopping the other process.`)
    stop(code ?? 1)
  })
  children.push(child)
}

if (runBackend) {
  console.log('Starting PixelPilot API on http://127.0.0.1:8000 ...')
  start('API', python, [
    '-m',
    'uvicorn',
    'app.main:app',
    '--reload',
    '--reload-dir',
    'backend',
    '--app-dir',
    'backend',
    '--host',
    '127.0.0.1',
    '--port',
    '8000',
  ])
}

if (runFrontend) {
  console.log('Starting the React app on http://localhost:5173 ...')
  if (isWindows) {
    start('React app', 'cmd.exe', ['/d', '/s', '/c', 'npm --prefix frontend run dev'], {
      windowsVerbatimArguments: true,
    })
  } else {
    start('React app', 'npm', ['--prefix', 'frontend', 'run', 'dev'])
  }
}

if (runBackend && runFrontend) {
  console.log('\nBoth services are starting. Open http://localhost:5173 once Vite is ready.')
  console.log('Press Ctrl+C to stop both.\n')
}

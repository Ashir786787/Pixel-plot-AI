/**
 * Development launcher for PixelPilot AI.
 *
 * `npm run dev` from the repository root starts the FastAPI backend and the
 * Vite dev server together. Use `npm run dev:backend` or `npm run dev:frontend`
 * to run one side only. No extra npm dependencies are required.
 */

import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { connect } from 'node:net'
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

const API_HOST = '127.0.0.1'
const API_PORT = 8000
const API_URL = `http://${API_HOST}:${API_PORT}`
const API_HEALTH_URL = `${API_URL}/api/health`
const UI_HOST = 'localhost'
const UI_PORT = 3000
const UI_URL = `http://${UI_HOST}:${UI_PORT}`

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
      // Kill the tree synchronously. The console also delivers Ctrl+C to the
      // npm/cmd wrapper, which can terminate this launcher before an async
      // taskkill runs and leave the API and UI listening on their ports.
      spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
        stdio: 'ignore',
      })
    } else {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), 300)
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

/**
 * Provider and model are confidential workspace details that `/api/health`
 * only returns to a signed-in admin, so an unauthenticated probe sees neither.
 */
function describeProvider(health) {
  if (!health.visionProvider) return 'provider hidden until sign-in'
  return `provider=${health.visionProvider}, model=${health.visionModel ?? 'unknown'}`
}

/** Return the health payload when a PixelPilot API answers, otherwise null. */
async function probeApi() {
  try {
    const response = await fetch(API_HEALTH_URL, { signal: AbortSignal.timeout(1500) })
    if (!response.ok) return null
    const body = await response.json()
    return body?.service === 'PixelPilot AI' ? body : null
  } catch {
    return null
  }
}

/** Whether something (not necessarily PixelPilot) is listening on the port. */
function portInUse(port, host = API_HOST) {
  return new Promise((resolve) => {
    const socket = connect({ port, host })
    socket.setTimeout(800)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => {
      socket.destroy()
      resolve(false)
    })
  })
}

async function waitForApi(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const health = await probeApi()
    if (health) {
      console.log(`API is ready: ${API_HEALTH_URL} (${describeProvider(health)})`)
      return true
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  console.warn(
    `\nThe API did not become ready within ${Math.round(timeoutMs / 1000)}s.\n` +
      'Check the log above for a Python error (missing key, port conflict, or dependency).',
  )
  return false
}

async function main() {
  let backendAlreadyRunning = false

  if (runBackend) {
    const existing = await probeApi()
    if (existing) {
      backendAlreadyRunning = true
      console.log(
        `PixelPilot API is already running on ${API_URL} ` +
          `(${describeProvider(existing)}). Reusing it.`,
      )
    } else if (await portInUse(API_PORT)) {
      console.error(
        `Port ${API_PORT} is already in use by another process.\n` +
          `Stop it, or run the API elsewhere with: uvicorn app.main:app --port 8001 ` +
          `(then start the UI with VITE_API_PROXY_TARGET=http://127.0.0.1:8001).`,
      )
      process.exit(1)
    }
  }

  if (runBackend && !backendAlreadyRunning) {
    console.log(`Starting PixelPilot API on ${API_URL} ...`)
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
      API_HOST,
      '--port',
      String(API_PORT),
    ])
  }

  if (runFrontend) {
    console.log(`Starting the React app on ${UI_URL} ...`)
    if (isWindows) {
      start('React app', 'cmd.exe', ['/d', '/s', '/c', 'npm --prefix frontend run dev'], {
        windowsVerbatimArguments: true,
      })
    } else {
      start('React app', 'npm', ['--prefix', 'frontend', 'run', 'dev'])
    }
  }

  if (runBackend && runFrontend) {
    console.log(`\nOpen ${UI_URL} once Vite is ready.`)
    console.log(`The UI proxies /api to ${API_URL}, so keep both processes running.`)
    console.log('Press Ctrl+C to stop both.\n')
  } else if (runFrontend) {
    console.log(`\nOpen ${UI_URL}. Press Ctrl+C to stop.\n`)
  }

  if (runBackend && !backendAlreadyRunning) {
    await waitForApi()
  }
}

main().catch((error) => {
  console.error(error)
  stop(1)
})

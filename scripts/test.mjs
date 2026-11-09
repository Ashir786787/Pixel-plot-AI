/**
 * Runs the backend test suite with the project's virtualenv.
 *
 * Used by `npm test` from the repository root so the command works the same on
 * Windows, macOS, and Linux without activating the environment.
 */

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const isWindows = process.platform === 'win32'
const backend = join(root, 'backend')
const python = join(
  backend,
  '.venv',
  ...(isWindows ? ['Scripts', 'python.exe'] : ['bin', 'python']),
)

if (!existsSync(python)) {
  console.error(
    `Backend virtualenv not found at ${python}\n` +
      'Create it from backend/ with: python -m venv .venv && ' +
      '.venv\\Scripts\\python.exe -m pip install -r requirements.txt',
  )
  process.exit(1)
}

const args = ['-m', 'pytest', '-q', ...process.argv.slice(2)]
const child = spawn(python, args, { cwd: backend, stdio: 'inherit' })
child.on('error', (error) => {
  console.error(`Could not run the backend tests: ${error.message}`)
  process.exit(1)
})
child.on('exit', (code) => process.exit(code ?? 1))

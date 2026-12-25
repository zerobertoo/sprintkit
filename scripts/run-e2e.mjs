// Starts the built server on a free port, runs the browser test against it and always stops the server.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'

async function freePort() {
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const { port } = probe.address()
  probe.close()
  await once(probe, 'close')
  return port
}

async function waitForHealth(baseUrl) {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(`${baseUrl}/health`)).ok) return
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('The server did not become healthy in time. Did you run "pnpm build"?')
}

const port = await freePort()
const baseUrl = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ['apps/server/src/index.ts'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
})

let exitCode = 1
try {
  await waitForHealth(baseUrl)
  exitCode = 0
  for (const script of [
    'e2e/two-browsers.mjs',
    'e2e/poker-throws.mjs',
    'e2e/group-card-flow.mjs',
  ]) {
    const test = spawn(process.execPath, [script, baseUrl], { stdio: 'inherit' })
    const [code] = await once(test, 'exit')
    if (code !== 0) exitCode = code ?? 1
  }
} catch (error) {
  console.error(error.message)
} finally {
  server.kill()
}
process.exit(exitCode)

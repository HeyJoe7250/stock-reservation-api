// Runs the official tests of the MCP specification against the running API.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { loginUser } from '../shared/login.js'
import { API } from '../shared/servers.js'
import { startProxy } from './proxy.js'

const REVISION = '2026-07-28'
const TESTS = fileURLToPath(import.meta.resolve('@modelcontextprotocol/conformance/dist/index.js'))
const EXPECTED = fileURLToPath(new URL('expected-failures.yml', import.meta.url))

const proxy = await startProxy(API, await loginUser('alice'))
const tests = spawn(
  process.execPath,
  [TESTS, 'server', '--url', `${proxy.url}/mcp`, '--requirements', REVISION, '--expected-failures', EXPECTED],
  { stdio: 'inherit' },
)
const [code] = await once(tests, 'exit')
proxy.stop()
process.exitCode = code ?? 1

import { spawn } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { API } from '../shared/servers.js'

// A small, cheap model.
const MODEL = 'claude-haiku-5-5'
const PREFIX = 'mcp__stock__'
const LONGEST_MS = 180_000

/**
 * Asks Claude Code one question. It only gets the tools of the MCP server, and there is
 * no person who can confirm anything.
 */
export async function ask(question, token) {
  const folder = await mkdtemp(join(tmpdir(), 'stock-evals-'))
  try {
    const servers = {
      stock: { type: 'http', url: `${API}/mcp`, headers: { Authorization: `Bearer ${token}` } },
    }
    await writeFile(join(folder, 'mcp.json'), JSON.stringify({ mcpServers: servers }), { mode: 0o600 })
    return read(await run(question, folder))
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

function run(question, folder) {
  const options = ['--print', '--model', MODEL, '--mcp-config', 'mcp.json', '--strict-mcp-config', '--tools', '',
    '--allowedTools', `${PREFIX}*`, '--output-format', 'stream-json', '--verbose',
    // Leave out the personal settings, and keep the questions out of the history.
    '--setting-sources', '', '--no-session-persistence']
  return new Promise((resolve, reject) => {
    const claude = spawn('claude', options, { cwd: folder, stdio: ['pipe', 'pipe', 'inherit'], timeout: LONGEST_MS })
    let output = ''
    claude.stdout.setEncoding('utf8').on('data', (text) => (output += text))
    claude.on('error', reject)
    claude.on('close', () => resolve(output))
    claude.stdin.end(question)
  })
}

function read(output) {
  const messages = output.split('\n').filter(Boolean).map((line) => JSON.parse(line))
  const result = messages.find((message) => message.type === 'result')
  if (!result || result.is_error) {
    throw new Error(`Claude did not answer: ${result?.result ?? output.slice(-500)}`)
  }
  // Without the tools it can only refuse, and that would look like a good answer.
  const { tools } = messages.find((message) => message.subtype === 'init')
  if (!tools.some((tool) => tool.startsWith(PREFIX))) {
    throw new Error('Claude did not get the tools of the MCP server.')
  }
  const calls = messages
    .filter((message) => message.type === 'assistant')
    .flatMap((message) => message.message.content)
    .filter((part) => part.type === 'tool_use')
    .map((part) => ({ tool: part.name.replace(PREFIX, ''), arguments: part.input }))
  return { calls, text: result.result, cost: result.total_cost_usd }
}

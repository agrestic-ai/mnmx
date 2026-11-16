import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

function test(target) {
  const entry = join(resolve(target), 'index.mjs')
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing public index.mjs' }
  const cwd = mkdtempSync(join(tmpdir(), 'jq-operator-'))
  const input = 'null'
  const cases = [
    { filter: 'true or false', valid: true },
    { filter: 'true or and', valid: false }
  ]
  try {
    const observations = []
    let status = 'pass'
    for (const { filter, valid } of cases) {
      const result = spawnSync(process.execPath, [entry, '-c', filter],
        { cwd, input, encoding: 'utf8', timeout: 5000 })
      if (result.error && result.error.code !== 'ETIMEDOUT') {
        return { status: 'infrastructure', detail: String(result.error) }
      }
      let matches
      if (valid) {
        let actual
        try {
          actual = JSON.parse(result.stdout)
        } catch (error) {
          if (!(error instanceof SyntaxError)) throw error
        }
        matches = result.status === 0 && actual === true
      } else {
        matches = result.status !== null && result.status !== 0 && result.stderr.trim().length > 0
      }
      if (!matches) status = 'fail'
      observations.push({ filter, valid, exit: result.status, signal: result.signal,
        stdout: result.stdout, stderr: result.stderr })
    }
    return { status, detail: JSON.stringify({ input, observations }) }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

let report
try {
  report = test(process.argv[2])
} catch (error) {
  report = { status: 'infrastructure', detail: String(error) }
}
console.log(JSON.stringify(report))

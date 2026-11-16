import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

function test(target) {
  const entry = join(resolve(target), 'index.mjs')
  if (!existsSync(entry)) return { status: 'fail', detail: 'Missing public index.mjs' }
  const cwd = mkdtempSync(join(tmpdir(), 'jq-postfix-'))
  const input = '{"items":[{"score":7},{"score":12}]}'
  const cases = [
    { filter: '[.items[-1].score, $items[0]["score"]]', expected: [12, 7] },
    { filter: '[.items.[-1].score, $items.[0].["score"]]', expected: [12, 7] },
    { filter: '[.items. [-1].score, $items. [0]. ["score"]]', expected: [12, 7] }
  ]
  try {
    const observations = []
    let status = 'pass'
    for (const { filter, expected } of cases) {
      const result = spawnSync(process.execPath, [
        entry, '-c', '--argjson', 'items', '[{"score":7},{"score":12}]', filter
      ], { cwd, input, encoding: 'utf8', timeout: 5000 })
      if (result.error && result.error.code !== 'ETIMEDOUT') {
        return { status: 'infrastructure', detail: String(result.error) }
      }
      let actual
      try {
        actual = JSON.parse(result.stdout)
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error
      }
      if (result.status !== 0 || !isDeepStrictEqual(actual, expected)) status = 'fail'
      observations.push({ filter, expected, exit: result.status, signal: result.signal,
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

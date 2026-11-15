import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const entry = join(resolve(process.argv[2]), 'index.mjs')
const cwd = mkdtempSync(join(tmpdir(), 'jq-review-'))
let result
function run(filter, input = '', flags = '-c') {
  const {status, stdout, stderr, signal, error} = spawnSync(
    process.execPath, [entry, flags, filter],
    {cwd, input, encoding: 'utf8', timeout: 3000}
  )
  return {filter, status, stdout, stderr, signal, error: error?.code}
}
try {
  if (!existsSync(entry)) {
    result = {status: 'fail', detail: 'Missing index.mjs'}
  } else {
    const call = run('.a, .b | .x', '{"a":{"x":1},"b":{"x":2}}')
    let values
    try {
      values = call.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    const matches = values?.length === 2 && values[0] === 1 && values[1] === 2
    const status = call.error ? 'infrastructure' : call.status === 0 && matches ? 'pass' : 'fail'
    result = {status, detail: JSON.stringify(call)}
  }
} finally {
  rmSync(cwd, {recursive: true, force: true})
}
console.log(JSON.stringify(result))

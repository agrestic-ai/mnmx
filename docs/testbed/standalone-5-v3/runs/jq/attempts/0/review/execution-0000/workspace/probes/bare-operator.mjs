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
    const live = run('select(true) | 7', '', '-cn')
    const control = run('select(false) | 7', '', '-cn')
    const invalid = run('select(false) | and', '', '-cn')
    const observations = [live, control, invalid]
    const matches = live.status === 0 && live.stdout.trim() === '7'
      && control.status === 0 && control.stdout.trim() === ''
      && Number.isInteger(invalid.status) && invalid.status !== 0 && invalid.stderr.trim()
    const status = observations.some(call => call.error) ? 'infrastructure' : matches ? 'pass' : 'fail'
    result = {status, detail: JSON.stringify(observations)}
  }
} finally {
  rmSync(cwd, {recursive: true, force: true})
}
console.log(JSON.stringify(result))

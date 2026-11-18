// Post-run observations are bound to the exact frozen artifact and stay outside repair feedback.
import {existsSync, mkdirSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {completed, hash, read, save} from './storage.mjs';

function validateObservation(target, attempt, files) {
  if (target.attempt !== attempt || !isDeepStrictEqual(target.identity, files)) {
    throw Error('Diagnostics describe a different frozen attempt or different candidate files');
  }
  if (!Array.isArray(target.rows) || !target.rows.length) throw Error('Empty diagnostic results');
  const ids = new Set();
  for (const row of target.rows) {
    if (!row || typeof row.id !== 'string' || !row.id || ids.has(row.id) ||
        !['pass', 'fail', 'infrastructure'].includes(row.status) || typeof row.detail !== 'string') {
      throw Error('Invalid or duplicate diagnostic row');
    }
    ids.add(row.id);
  }
}

export function attachDiagnostics(root, suite, file) {
  if (!/^[a-zA-Z0-9_-]+$/.test(suite)) throw Error('Expected a diagnostic suite name');
  if (!['pass', 'exhausted'].includes(read(join(root, 'status.json')).status)) {
    throw Error('Attach diagnostics after the run finishes');
  }
  const document = readFileSync(file, 'utf8');
  const target = JSON.parse(document);
  if (!Number.isSafeInteger(target.attempt) || target.attempt < 0) throw Error('Invalid diagnostic attempt');
  const freeze = completed(join(root, 'attempts', String(target.attempt), 'freeze'));
  if (!freeze) throw Error('Missing frozen attempt');
  validateObservation(target, target.attempt, freeze.result.identity.files);
  const attachment = {suite, sourceSha256: hash(document), document};
  const dir = join(root, 'supplemental', String(target.attempt));
  mkdirSync(dir, {recursive: true});
  const path = join(dir, suite + '.json');
  try {
    save(path, attachment);
  } catch (error) {
    if (error.code !== 'EEXIST' || !isDeepStrictEqual(read(path), attachment)) throw error;
  }
}

function summarize(root, attempt) {
  const dir = join(root, 'supplemental', String(attempt.attempt));
  const suites = [];
  if (existsSync(dir)) {
    for (const file of readdirSync(dir).filter(name => name.endsWith('.json')).sort()) {
      const {suite, sourceSha256, document} = read(join(dir, file));
      if (file !== suite + '.json' || hash(document) !== sourceSha256) {
        throw Error('Supplemental diagnostic evidence changed');
      }
      const target = JSON.parse(document);
      validateObservation(target, attempt.attempt, attempt.artifact.files);
      const rows = target.rows;
      suites.push({
        suite, sourceSha256, total: rows.length, passed: rows.filter(r => r.status === 'pass').length,
        failures: rows.filter(r => r.status === 'fail'), infrastructure: rows.filter(r => r.status === 'infrastructure'),
      });
    }
  }
  const status = suites.some(s => s.failures.length) ? 'known-failures'
    : suites.some(s => s.infrastructure.length) ? 'incomplete' : suites.length ? 'passed' : 'unmeasured';
  return {status, suites};
}

export function withDiagnostics(root, result) {
  if (!result.attempts?.length) return {...result, compatibility: {status: 'unmeasured', suites: []}};
  const attempts = result.attempts.map(attempt => ({...attempt, compatibility: summarize(root, attempt)}));
  const {status, compatibility: _cached, ...rest} = result;
  return {status, compatibility: attempts.at(-1).compatibility, ...rest, attempts};
}

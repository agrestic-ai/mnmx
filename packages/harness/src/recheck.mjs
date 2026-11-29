import {cpSync,existsSync,mkdirSync,renameSync,writeFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {lock,read,save} from './storage.mjs';
import {randomUUID} from 'node:crypto';
import {candidateIdentity,loopReceipt,recheckHistory} from './review-evidence.mjs';
import {verifyCopy} from './candidate.mjs';
import {verifyCandidate} from './project-verification.mjs';
import {recheckSupervised} from './supervised.mjs';

export async function recheckCommand(args) {
  const {positionals,values} = parseArgs({args,allowPositionals:true,options:{turn:{type:'string'},env:{type:'string'},'scratch-env':{type:'string',multiple:true}}});
  if (positionals.length!==1) throw Error('Expected recheck RUN [--env FILE] [--scratch-env NAME]');
  const run = realpathSync(positionals[0]);
  const env = values.env ? read(values.env) : {};
  const scratchEnv = values['scratch-env'] ?? [];
  if (!env || typeof env !== 'object' || Array.isArray(env) || Object.entries(env).some(([k,v])=> !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) || typeof v !== 'string' || v.includes('\0')) ||
      scratchEnv.some(k=>!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k))) throw Error('Invalid verifier environment');
  if (existsSync(join(run,'state.json'))) {
    if (values.turn!==undefined) throw Error('A supervised run has one candidate turn');
    return recheckSupervised(run,env,scratchEnv);
  }
  const release = lock(run);
  try {
    const report = read(join(run,'result.json'));
    const entry = values.turn===undefined ? report.turns?.findLast(t=>t.receipt?.candidate) : report.turns?.find(t=>t.turn===Number(values.turn));
    if (!entry?.receipt?.candidate) throw Error('This turn has no pinned candidate and verifier receipt');
    const receipt = entry.receipt;
    if (candidateIdentity(receipt.candidate).digest !== receipt.candidateDigest) throw Error('Retained candidate changed since verification');
    if (!receipt.command && !entry.assignment?.item.evidence?.length) throw Error('No registered verifier');
    const result = await verifyCopy({loopCheck:receipt.command,replayCases:[],verifierEnv:{...receipt.environment,...env},scratchEnv,commandTimeoutMs:receipt.timeoutMs},receipt.candidate,run,false,Date.now()+receipt.timeoutMs);
    if (result.passed && entry.assignment?.item.evidence?.length) {
      const workspace = join(result.directory,'registered-workspace');
      cpSync(receipt.candidate,workspace,{recursive:true});
      const scratch = join(result.directory,'registered-scratch');
      mkdirSync(scratch);
      const overrides = {...receipt.environment,...env,...Object.fromEntries(scratchEnv.map(k=>[k,scratch]))};
      result.evidence = await verifyCandidate(result.directory,entry.assignment,workspace,result.directory,receipt.timeoutMs,[],overrides);
      result.passed = !result.evidence.failure && !result.evidence.remaining.length;
    }
    const verdict = {at:new Date().toISOString(),status:result.passed?'verified':'blocked',turn:entry.turn,candidateDigest:receipt.candidateDigest,result};
    const dir = join(run,'rechecks');
    mkdirSync(dir,{recursive:true});
    const rechecks = recheckHistory(run);
    save(join(dir,String(rechecks.length+1).padStart(8,'0')+'.json'),verdict);
    rechecks.push(verdict);
    const tmp = join(run,randomUUID()+'.tmp');
    writeFileSync(tmp,JSON.stringify({...loopReceipt(report),latestVerification:verdict.status,rechecks},null,2));
    renameSync(tmp,join(run,'receipt.json'));
    return verdict;
  } finally {release();}
}

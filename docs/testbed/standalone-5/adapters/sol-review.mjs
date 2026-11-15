import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {spawn} from 'node:child_process';
const [project,requestPath]=process.argv.slice(2);
const request=JSON.parse(readFileSync(requestPath,'utf8')),dir=dirname(requestPath);
const referencePath=new URL('../projects/'+project+'/evidence/review-reference.json',import.meta.url);
const reference=JSON.parse(readFileSync(referencePath,'utf8'));
const prompt=`You are the independent Sol reviewer in a fixed-goal Agrestic reconstruction. Read all files in ${request.bundle}. Review ${request.candidate} against those acceptance entries and exclusions. Do not modify any candidate or requirement file. Use scratch directories under /tmp for probes and runtime data. A different valid architecture is acceptable. You may read candidate source and run it. Do not read other attempts, check suites, held-out data, or original implementation source. Do not import or copy the target implementation into the candidate.

You are authorized to EXECUTE the pinned original using only the public launcher below. For every NEW proposed behavioral failure, run the same probe against the candidate and pinned original. If both fail, do not claim a reconstruction defect: mention this as an original/contract discrepancy in your summary, with no actionable finding unless the explicit goal unambiguously requires behavior independently of original compatibility. Visible failures already reported by the harness are validated against the original and may be cited directly. Do not invent unstated feature requirements. Each actionable finding must quote the exact acceptance entry, give reproducible inputs and observed outputs, and explain scope. Distinguish candidate failure from unavailable runtime or sandbox restrictions. If blocked, report the limitation honestly; do not make a speculative actionable finding.

Original public launcher (not source-inspection permission):
${JSON.stringify(reference,null,2)}

Browser tools, when useful: dynamically import /Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs after setting PLAYWRIGHT_BROWSERS_PATH=/tmp/agrestic-deep-browsers. Use localhost servers and scratch state only. Do not install dependencies into the candidate. Make a bounded review of meaningful in-scope behavior, then return JSON matching the schema, requestHash verbatim. Pass has no findings. Fail has at least one actionable finding. Include original comparison evidence in summary/findings.

Request:
${JSON.stringify(request,null,2)}`;
writeFileSync(join(dir,'scope-review-prompt.txt'),prompt);
const executable='/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex';
const args=['exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--model','gpt-6.1-sol','--sandbox','workspace-write','--cd',dirname(request.workspace),'--json','-c','approval_policy="never"','-c','sandbox_workspace_write.network_access=true','--output-schema',join(dir,'response-schema.json'),'--output-last-message',request.responsePath,'-'];
const providerSessions=[];let partial='';
writeFileSync(join(dir,'scope-review-launch.json'),JSON.stringify({model:'gpt-6.1-sol',executable,args,reference,requestHash:request.requestHash},null,2)+'\n');
const child=spawn(executable,args,{stdio:['pipe','pipe','inherit']});
child.stdout.on('data',data=>{process.stdout.write(data);partial+=data;const lines=partial.split('\n');partial=lines.pop();for(const line of lines)try{const e=JSON.parse(line);if(e.type==='thread.started')providerSessions.push(e.thread_id);}catch{}});
child.stdin.end(prompt);
child.on('error',e=>{console.error(e);process.exitCode=2;});
child.on('close',(code,signal)=>{writeFileSync(join(dir,'scope-review-provenance.json'),JSON.stringify({requestedModel:'gpt-6.1-sol',providerSessions,exitCode:code,signal,isolation:'instruction-only read isolation; workspace-write with networking for localhost compatibility probes; harness verifies candidate unchanged'},null,2)+'\n');process.exitCode=code??2;});

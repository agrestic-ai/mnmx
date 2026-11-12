/** Exact response contract shared by the live runner and agent-side submission helper. */
import {readFileSync,writeFileSync,existsSync,realpathSync,lstatSync,linkSync,unlinkSync} from 'node:fs';
import {resolve,dirname,join,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export const responseSchema={common:{requestHash:'exact request.requestHash',model:'exact request.model',agentId:'actual coordinator-dispatched agent identity'},review:{verdict:['pass','fail'],findings:'array; pass requires empty, fail requires at least one grounded finding',reportPath:'absolute nonempty file inside reviewOutput'},finding:['goalId','entryId','classification','expected','observed','evidence','requirementQuote','scopeJustification']};
function evidence(root,p){if(typeof p!=='string'||!isAbsolute(p)||!resolve(p).startsWith(resolve(root)+sep)||!realpathSync(p).startsWith(realpathSync(root)+sep)||!lstatSync(p).isFile()||!readFileSync(p).length)throw Error('Evidence must be a nonempty file inside reviewOutput');}
export function validateResponse(request,response){
 if(response.requestHash!==request.requestHash||response.model!==request.model||typeof response.agentId!=='string'||!response.agentId.trim())throw Error('Invalid agent identity or response hash');
 if(request.kind!=='review')return;
 if(!['pass','fail'].includes(response.verdict)||!Array.isArray(response.findings))throw Error('Review verdict must be literal pass or fail and findings must be an array');
 evidence(request.reviewOutput,response.reportPath);
 const specs=JSON.parse(readFileSync(join(request.bundle,'goals.json'),'utf8'));
 for(const f of response.findings){const g=specs.find(g=>g.id===f.goalId);if(!g||!Object.hasOwn(g.acceptance,f.entryId)||!['classification','expected','observed'].every(k=>typeof f[k]==='string'&&f[k].trim()))throw Error('Finding must cite existing acceptance and explain expected/observed behavior');evidence(request.reviewOutput,f.evidence);if(request.scopeGrounding?.required&&(!f.requirementQuote?.trim()||!g.acceptance[f.entryId].includes(f.requirementQuote)||!f.scopeJustification?.trim()))throw Error('Finding requires exact acceptance quote and scope justification');}
 if(response.verdict==='pass'&&response.findings.length)throw Error('Pass review cannot contain actionable findings');
 if(response.verdict==='fail'&&!response.findings.length)throw Error('Fail review requires actionable cited findings');
}
export function submitResponse(requestPath,response){const request=JSON.parse(readFileSync(requestPath,'utf8'));validateResponse(request,response);const dir=dirname(requestPath);let n=0;while(existsSync(join(dir,n?`response-${n}.json`:'response.json')))n++;if(n&&!existsSync(join(dir,`validation-${n-1}.json`)))throw Error('Prior response has not been rejected; refusing unsolicited correction');const path=join(dir,n?`response-${n}.json`:'response.json');const temp=path+`.${process.pid}.tmp`;writeFileSync(temp,JSON.stringify(response,null,2)+'\n',{flag:'wx'});linkSync(temp,path);unlinkSync(temp);return path;}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(submitResponse(resolve(process.argv[2]),JSON.parse(readFileSync(resolve(process.argv[3]),'utf8'))));}catch(e){console.error(e.message);process.exitCode=1;}}

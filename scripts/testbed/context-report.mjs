/** Derived progress only: prepared files never imply a live agent or completed review. */
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../docs/testbed/',import.meta.url));
const base=join(root,'context-validation');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const count=rows=>({total:rows.length,pass:rows.filter(r=>r.status==='pass').length,nonpassing:rows.filter(r=>r.status!=='pass').map(r=>({id:r.id,status:r.status}))});
const flattenBaseline=v=>Array.isArray(v)?v:v.original?Object.values(v.original).flat():Object.values(v.suites).flatMap(s=>s.results);
const projects=read(join(root,'context-v1/migration.json')).projects.map(p=>{
 const latest=join(base,'suites-v3',p.project);
 const expanded=existsSync(latest)?latest:join(base,'suites-v2',p.project);
 const suiteRoot=existsSync(expanded)?expanded:join(base,'suites',p.project),config=read(join(suiteRoot,'suite-config.json'));
 const cases=config.suites.flatMap(s=>read(s.cases));
 const baseline=count(flattenBaseline(read(join(suiteRoot,'baseline-results.json'))));
 const directory=join(base,'runs',p.project);
 const runs=existsSync(directory)?readdirSync(directory).filter(x=>/^iteration-\d+$/.test(x)).sort().map(name=>{
   const dir=join(directory,name),results=join(dir,'check/attempt-0/results.json'),review=join(dir,'review/report.md');
   return {iteration:name,path:dir,artifactFrozen:existsSync(join(dir,'artifact.json')),registered:existsSync(results)?count(read(results)):null,reviewReport:existsSync(review)?review:null};
 }):[];
 const repair=join(directory,'coached-repair-1/check');
 const followup=join(base,'final-pass-2',p.project);
 const final=existsSync(join(repair,'driver.json'))?repair:existsSync(join(followup,'driver.json'))?followup:join(base,'final-pass-1',p.project),driver=join(final,'driver.json'),results=join(final,'attempt-0/results.json');
 const finalPass=existsSync(driver)?{path:final,status:read(driver).status,results:existsSync(results)?count(read(results)):null}:null;
 if(finalPass?.results && finalPass.results.total!==cases.length)finalPass.status='superseded: expanded suite pending';
 return {project:p.project,entries:p.acceptanceEntries,cases:cases.length,coverage:join(suiteRoot,'coverage.md'),baseline,runs,finalPass};
});
const freshPath=join(base,'fresh-replay-2026-11-12.json');
const freshReplay=existsSync(freshPath)?read(freshPath):undefined;
const output={generated:new Date().toISOString(),...(freshReplay?{freshReplay}:{}),...(existsSync(join(base,'revised-replay-2026-11-12.json'))?{revisedReplay:read(join(base,'revised-replay-2026-11-12.json'))}:{}),scope:'23 previously defined open-source compatibility projects; retained contract limits are explicit in coverage maps',projects};
writeFileSync(join(base,'status.json'),JSON.stringify(output,null,2)+'\n');
let md='# Inherited-context validation runs\n\nFresh isolated builds use the versioned inherited-context requirements. Candidate checks run through Agrestic with protected acceptance obligations. Goal-only builds, independent reviews and any later coached repairs remain separate artifacts. Shared-filesystem isolation is by instruction.\n\nEvery project has a breadth map and an executed pinned-original baseline. Baseline failures remain visible; they are not automatically used to weaken requirements. A green registered suite is not completion while independent review or reproduced failures remain unresolved.\n\n| Project | Entries | Suite cases | Original baseline | Consolidated expanded result | Initial independent review |\n|---|---:|---:|---:|---|---|\n';
for(const p of projects){const final=p.finalPass;md+=`| ${p.project} | ${p.entries} | ${p.cases} | ${p.baseline.pass}/${p.baseline.total} | ${final?.results?`${final.results.pass}/${final.results.total} (${final.status})`:'pending'} | ${p.runs.some(r=>r.reviewReport)?'available; see report':'pending'} |\n`;}
md+='\nSee status.json for exact paths and nonpassing IDs; suites-v2/<project>/coverage.md (or suites-v3 where present) for breadth and omissions; runs/<project>/iteration-N for frozen requirements, reconstructions, measurement evidence and reviews. Existing historical reconstructions are comparative evidence only and are not counted as fresh runs. See goal-refinements.md for justified context corrections.\n';
md+='\nConsolidated checks are append-only in final-pass-1/<project>; later explicitly coached repairs are checked in runs/<project>/coached-repair-1/check, with selection manifests, exact engine/source/suite hashes, all case results, and protected-obligation measurements. Final independent scrutiny is in final-library-review and the selected large-project run final-review directories. This is finite validation of the declared compatibility slices, not full upstream equivalence or a claim of replay convergence. Scope ambiguities and reference defects remain explicitly labeled in the individual review and coverage reports.\n';
if(existsSync(join(base,'completion-audit.json'))){
 const audit=read(join(base,'completion-audit.json'));
 md+=`\n## Verified result\n\n${audit.projects} projects, ${audit.acceptanceEntries} protected acceptance entries, and ${audit.cases} selected suite cases pass. The latest engine check passed ${audit.engineTests} tests, typecheck and build. [Completion audit](completion-audit.json) records the selected artifacts and confirms their source, requirements, suites and engine match the pinned evidence. [Engine changes](engine-fixes.md) and [goal refinements](goal-refinements.md) explain the fixes.\n\nRedis and ripgrep needed explicitly coached repairs after independent final review; their original goals-only artifacts and failing results remain preserved. All other selected artifacts are fresh goals-only builds. No new unchanged-goals replay was used to claim convergence.\n\n[Library audit](final-library-review/report.md), [Redis repair review](runs/redis/coached-repair-1/review/report.md), [ripgrep repair review](runs/ripgrep/coached-repair-1/review/report.md), and [Excalidraw review](runs/excalidraw/iteration-2/final-review/report.md) retain decided probes and unspecified diagnostic differences. Flattie's v3 correction assigns the scalar own-data-key case to the leaves entry; its [rerun baseline](final-pass-2/flattie-attribution-baseline.json) preserves the original failure and explains the historical copied metadata.\n\nTo reproduce a selected run, use its config.json with scripts/testbed/loop.mjs after replacing output with a new absolute, nonexistent directory. Keep source, bundle, suiteRoot, suites, timeout and zero-repair budget unchanged. Redis and browser checks need loopback access; Excalidraw needs the documented Playwright browser. Requirements and source are frozen in each selected run, and original revision/archive identities are in the suite baseline records. Preparation defaults still select context-v1; use the selected versioned bundle and suite-config paths from status.json/run metadata to reproduce the refined validation.\n`;
}
if(freshReplay)md=md.replace('# Inherited-context validation runs\n','# Inherited-context validation runs\n\n**Earlier uncoached replay:** Redis passes 49/49; ripgrep passes 84/86 and fails two regex cases. See the [fresh replay report](fresh-replay-2026-11-12.md). The cohort table below retains the earlier selected artifacts, including coached repairs; it does not describe this new experiment.\n');
if(existsSync(join(base,'revised-replay-2026-11-12.json')))md=md.replace('# Inherited-context validation runs\n','# Inherited-context validation runs\n\n**Latest revised-goals replay:** Redis passes 53/53 and ripgrep passes 86/86 registered cases, using fresh uncoached builders. Independent review found two additional ripgrep Unicode capture-name failures. See the [revised replay report](revised-replay-2026-11-12.md); earlier results below remain historical.\n');
writeFileSync(join(base,'README.md'),md);
console.log(JSON.stringify({projects:projects.length,cases:projects.reduce((n,p)=>n+p.cases,0),freshMeasured:projects.filter(p=>p.runs.some(r=>r.registered)).length}));

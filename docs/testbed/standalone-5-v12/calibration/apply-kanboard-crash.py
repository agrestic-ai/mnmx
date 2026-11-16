from pathlib import Path
import json, hashlib, shutil, subprocess, datetime
root=Path(__file__).resolve().parents[1]
prior=root.parent/'standalone-5-v11'
caldir=root.parent/'standalone-iterations/calibration/kanboard-crash-classification'
read=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def save(p,v):
 p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,indent=2)+'\n')
def files(p):
 return {str(f.relative_to(p)):sha(f) for f in sorted(p.rglob('*')) if f.is_file()}
assert not (root/'runs').exists()
prep=read(root/'preparation.json');assert prep['status']=='ready'
project=root/'projects/kanboard'; evidence=project/'evidence/crash-classification-calibration'
assert not evidence.exists();evidence.mkdir()
originals=evidence/'original-preparation';originals.mkdir()
for filename in ('preparation.json','config-manifest.json'):
 shutil.copy2(root/filename,originals/filename)
for name in ('jq','ninja','memcached','kanboard','mermaid'):
 p=root/'projects'/name;d=originals/name;d.mkdir()
 for f in ('config.json','run-input-hashes.json','evidence/freeze.json'):
  shutil.copy2(p/f,d/Path(f).name)
for f in ('retained-probes.json','retained-cases.json'):
 shutil.copy2(project/'checks'/f,originals/f)
shutil.copy2(root/'adapters/review-with-scope.mjs',originals/'review-with-scope.mjs')
historical={}
for name in ('jq','ninja','memcached','kanboard','mermaid'):
 historical.update({str(prior/p):h for p,h in read(prior/'projects'/name/'run-input-hashes.json').items()})
cal=read(caldir/'calibration.json');assert sha(Path(cal['originalSourcePath']))==cal['originalSha256'];assert sha(Path(cal['correctedSourcePath']))==cal['correctedSha256']
historical[cal['originalSourcePath']]=cal['originalSha256']
proof=read(caldir/'corrected-results.json')
assert all(row['response']['status']==row['expected'] and row['sourceUnchanged'] and row['copyUnchanged'] for row in proof['results'])
assert proof['probeSha256']==cal['correctedSha256']
prep['status']='calibrating';save(root/'preparation.json',prep)
try:
 checks=project/'checks';registry=read(checks/'retained-cases.json');pins=read(checks/'retained-probes.json')
 oldcase=next(c for c in registry if c['id']==cal['oldCaseId']);oldpin=next(p for p in pins if p['id']==cal['oldCaseId'])
 assert oldpin['sha256']==cal['originalSha256'];assert sha(checks/oldpin['file'])==cal['originalSha256']
 assert oldcase['goalId']==cal['goalId'] and oldcase['entryId']==cal['entryId']
 goal=next(g for g in read(project/'goals/goals.json') if g['id']==cal['goalId']);assert goal['acceptance'][cal['entryId']]==cal['requirementQuote']
 newfile='retained-probes/'+cal['newProbeId']+'.mjs';shutil.copy2(cal['correctedSourcePath'],checks/newfile)
 replacement={**oldpin,'id':cal['newCaseId'],'priorProbeId':cal['newProbeId'],'file':newfile,'sha256':cal['correctedSha256'],'sourcePath':cal['correctedSourcePath'],'calibration':{'manifest':str(caldir/'calibration.json'),'manifestSha256':sha(caldir/'calibration.json'),'proof':str(caldir/'corrected-results.json'),'proofSha256':sha(caldir/'corrected-results.json'),'supersedesCaseId':cal['oldCaseId'],'supersedesProbeId':cal['oldProbeId'],'supersedesSha256':cal['originalSha256'],'behaviorAssertionUnchanged':True},'originalAdmission':oldpin}
 save(checks/'retained-cases.json',[{**c,'id':cal['newCaseId']} if c['id']==cal['oldCaseId'] else c for c in registry])
 save(checks/'retained-probes.json',[replacement if p['id']==cal['oldCaseId'] else p for p in pins])
 supersessions=read(checks/'probe-supersessions.json') if (checks/'probe-supersessions.json').exists() else []
 supersessions.append({'oldCase':oldcase,'oldPin':oldpin,'newCaseId':cal['newCaseId'],'newProbeId':cal['newProbeId'],'newFile':newfile,'newSha256':cal['correctedSha256'],'reason':cal['classification'],'goalsChanged':False,'oldSourcePreserved':True,'calibration':str(caldir/'calibration.json')})
 save(checks/'probe-supersessions.json',supersessions)
 adapter=root/'adapters/review-with-scope.mjs';text=adapter.read_text();needle='Do not catch arbitrary probe errors and call them product failures.'
 addition=' After a healthy positive control succeeds, a controlled request that makes the target exit without an external signal or causes a recognized connection loss is a product fail when the cited contract requires a response. Capture child exit code/signal, stderr and the request stage in the probe evidence; do not label a demonstrated target crash or disconnect as infrastructure. Missing runtime/tooling, socket permission or resource errors, external signals, and unrecognized probe exceptions remain infrastructure. Preserve these distinctions and do not infer a product failure from a failed fetch alone.'
 assert text.count(needle)==1;adapter.write_text(text.replace(needle,needle+addition))
 # Refresh repair-only source disclosure for every project: the inherited list omits newer admissions.
 for name in ('jq','ninja','memcached','kanboard','mermaid'):
  p=root/'projects'/name;c=read(p/'config.json');visible={x['id']:x for suite in c['checks']['visible'] for x in read(p/'checks'/suite['cases'])};disclosures=[]
  for pin in read(p/'checks/retained-probes.json'):
   row=visible[pin['id']];assert row['goalId']==pin['goalId'] and row['entryId']==pin['entryId'];assert sha(p/'checks'/pin['file'])==pin['sha256'];disclosures.append({k:pin[k] for k in ('id','goalId','entryId','file','sha256')})
  c['repairChecks']=disclosures;save(p/'config.json',c)
 # New originals baseline: all Kanboard visible, retained, and held-out checks.
 c=read(project/'config.json');original=(project/c['reviewerProbes']['original']).resolve();protected={d:files(project/d) for d in ('goals','checks','original','original-adapter') if (project/d).exists()};suites=[]
 for split in ('visible','heldout'):
  for suite in c['checks'][split]:
   out=evidence/'baselines'/split/suite['id'];out.mkdir(parents=True)
   argv=[s.replace('{node}',shutil.which('node')).replace('{checks}',str(checks)).replace('{candidate}',str(original)) for s in suite['command']]
   save(out/'invocation.json',{'argv':argv,'cwd':str(project),'timeoutMs':c.get('checkTimeoutMs',180000)})
   result=subprocess.run(argv,cwd=project,capture_output=True,timeout=c.get('checkTimeoutMs',180000)/1000)
   (out/'stdout.log').write_bytes(result.stdout);(out/'stderr.log').write_bytes(result.stderr);save(out/'execution.json',{'exitCode':result.returncode})
   assert result.returncode==0, 'Baseline process failure: '+str(out)
   rows=json.loads(result.stdout);registered=read(checks/suite['cases']);assert len(rows)==len(registered) and len(set(r['id'] for r in rows))==len(rows)
   for row in rows:
    case=next(x for x in registered if x['id']==row['id']);assert case['goalId']==row['goalId'] and case['entryId']==row['entryId']
   expected={'kanboard-'+split+'-19'} if suite['id']!='retained-visible' else set();failures=[r for r in rows if r['status']!='pass'];assert all(r['status']=='fail' and r['id'] in expected for r in failures);assert expected==set(r['id'] for r in failures)
   save(out/'results.json',rows);suites.append({'split':split,'suite':suite['id'],'passed':len(rows)-len(failures),'total':len(rows),'expectedOriginalFailures':failures,'unexpectedFailures':[],'resultsPath':str((out/'results.json').relative_to(project))})
   for d,h in protected.items():assert files(project/d)==h,d
 # Refresh all config/input identities; retain the pre-calibration manifests above.
 manifest=read(root/'config-manifest.json')
 for name in ('jq','ninja','memcached','kanboard','mermaid'):
  p=root/'projects'/name;assert files(p/'goals')==files(prior/'projects'/name/'goals')
  protectedProject={}
  for sub in ('goals','checks','original','original-adapter'):
   if (p/sub).exists():protectedProject.update({sub+'/'+f:h for f,h in files(p/sub).items()})
  save(p/'evidence/freeze.json',{'files':protectedProject,'note':'Original baseline qualified; goals unchanged. Kanboard versioned crash classification calibration and refreshed repair-only visible source disclosures precede dispatch; original preparation retained in calibration addendum.'})
  runpins={'projects/'+name+'/'+f:h for f,h in protectedProject.items()};runpins['projects/'+name+'/config.json']=sha(p/'config.json');save(p/'run-input-hashes.json',runpins)
  item={'configPath':str(p/'config.json'),'configSha256':sha(p/'config.json'),'inputManifestSha256':sha(p/'run-input-hashes.json')}
  next(x for x in prep['projects'] if x['project']==name).update(item);next(x for x in manifest['projects'] if x['project']==name).update(item)
  if name=='kanboard':next(x for x in prep['projects'] if x['project']==name)['calibratedSuites']=suites
 for p,h in historical.items():assert sha(Path(p))==h,p
 addendum={'time':datetime.datetime.now(datetime.timezone.utc).isoformat(),'calibration':cal,'sourceCalibrationManifestSha256':sha(caldir/'calibration.json'),'proofSha256':sha(caldir/'corrected-results.json'),'goalsUnchanged':True,'historicalInputsUnchanged':True,'candidateUnchanged':True,'oldSourcePreserved':sha(checks/oldpin['file'])==cal['originalSha256'],'oldCaseReplacedByNewVersion':True,'repairChecksRefreshedForAllProjects':True,'reviewerClassificationGuidanceAdded':True,'suites':suites,'originalPreparation':'original-preparation','oldAdapterSha256':sha(originals/'review-with-scope.mjs'),'newAdapterSha256':sha(adapter)}
 save(evidence/'addendum.json',addendum)
 prep['status']='ready';prep.setdefault('calibrationAddenda',[]).append(str((evidence/'addendum.json').relative_to(root)));manifest['adapters']=files(root/'adapters');manifest.setdefault('calibrationAddenda',[]).append(str((evidence/'addendum.json').relative_to(root)))
 save(root/'preparation.json',prep);save(root/'config-manifest.json',manifest)
 save(root/'runtime/calibration-provenance.json',{'calibrationAddendum':str((evidence/'addendum.json').relative_to(root)),'calibrationAddendumSha256':sha(evidence/'addendum.json'),'adapters':files(root/'adapters'),'advanceHelperSha256':sha(root.parent/'standalone-iterations/advance.mjs'),'runtimeUnchangedFromPrior':True,'harnessVersion':'0.4.2','modelSessionsLaunched':False})
 print(json.dumps({'status':'ready','projects':len(prep['projects']),'kanboardSuites':suites,'newCaseId':cal['newCaseId'],'goalsUnchanged':True,'oldInputsUnchanged':True},indent=2))
except Exception as error:
 prep['status']='calibration-failed';prep['calibrationError']=str(error);save(root/'preparation.json',prep);raise

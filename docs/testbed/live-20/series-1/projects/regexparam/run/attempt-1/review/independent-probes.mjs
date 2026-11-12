import assert from 'node:assert/strict';
const {parse,inject}=await import(process.argv[2]+'/index.js');
const named=parse('/teams/:team/videos/:clip.mp4');
assert.deepEqual(named.keys,['team','clip']);assert.deepEqual(named.pattern.exec('/TEAMS/alpha/videos/trailer.mp4/').slice(1),['alpha','trailer']);assert.equal(named.pattern.test('/teams/alpha/videos/trailer.webm'),false);
console.log('PASS regexparam-parse named-parameters,suffix-parameter: combined route');
const wildcard=parse('/assets/*?');assert.deepEqual(wildcard.keys,['*']);assert.equal(wildcard.pattern.test('/assets'),true);assert.equal(wildcard.pattern.exec('/assets/css/site/main.css')[1],'css/site/main.css');
console.log('PASS regexparam-parse wildcards: optional missing slash and deep capture');
assert.equal(inject('/teams/:team/videos/:clip.mp4/',{team:'alpha',clip:'trailer'}),'/teams/alpha/videos/trailer.mp4/');assert.equal(inject('/assets/*',{'*':'css/site.css'}),'/assets/css/site.css');assert.equal(inject('/teams/:team/:clip?',{}),'/teams/:team');
console.log('PASS regexparam-inject inject-values,inject-missing: suffix trailing slash, wildcard and absent optional');

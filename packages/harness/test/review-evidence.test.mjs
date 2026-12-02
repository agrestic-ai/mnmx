import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {resolveCitations} from '../src/review-evidence.mjs';

const captureId = 'capture:4a915ae3-5d50-4576-ac04-cd9307364a1e';
const path = '/history/run-ejMhat/captures/' + captureId.slice(8);
const legacyId = 'source:' + path.slice('/history/'.length);
const capture = {id:captureId, path, sha256:'digest'};

test('resolves a retained capture path to its registered ID and records the correction', () => {
  const citation = {artifactId:legacyId, observation:'Receipt'};
  const review = {evidence:[citation]};
  resolveCitations(review, [capture], c => c.path === path && c.sha256 === capture.sha256);
  assert.deepEqual(review.evidence, [{artifactId:captureId, originalArtifactId:legacyId, path, sha256:'digest', observation:'Receipt'}]);
  assert.equal(review.evidenceFollowUps, undefined);
});

test('carries unknown, ambiguous and mismatched citations into evidence follow-up', () => {
  for (const catalog of [[], [capture, {...capture, id:'capture:other'}], [capture]]) {
    const missing = () => ({artifactId:legacyId, observation:'Receipt'});
    const valid = {path:'verified.txt', quote:'Retained'};
    const review = {
      summary:'The receipt proves delivery', gap:'A verified delivery needs implementation', nextStep:'Implement',
      evidence:[missing(), valid],
      criteria:{delivery:{demonstrated:'Delivered', unverified:null, build:'r1', evidence:[missing()]}},
      assessments:[{claim:'Delivered', status:'passed', basis:'Receipt', evidence:[missing()]},
        {claim:'Unrelated', status:'failed', basis:'Project file', evidence:[valid]}],
    };
    resolveCitations(review, catalog, c => c.path === valid.path);
    assert.equal(review.gap, null);
    assert.equal(review.nextStep, null);
    assert.deepEqual(review.evidence, [valid]);
    assert.equal(review.evidenceFollowUps.length, 3);
    assert.equal(review.evidenceFollowUps[0].citation.artifactId, catalog.length === 1 ? captureId : legacyId);
    assert.deepEqual(review.criteria.delivery, {demonstrated:null, unverified:'Unverified claim: Delivered Recover and check the cited evidence.', build:null, evidence:[]});
    assert.equal(review.assessments[0].status, 'unknown');
    assert.deepEqual(review.assessments[0].evidence, []);
    assert.equal(review.assessments[1].status, 'failed');
  }
});

test('verifies a registered capture cited by exact path and digest', () => {
  const candidate = {path, sha256:capture.sha256, observation:'Receipt'};
  const review = {evidence:[candidate, {...candidate, sha256:'different'}]};
  resolveCitations(review, [capture], citation => citation.artifactId === captureId);
  assert.deepEqual(review.evidence, [{...candidate, artifactId:captureId}]);
  assert.equal(review.evidenceFollowUps.length, 1);
});

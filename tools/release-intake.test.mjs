import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewRelease } from './release-intake.mjs';

const base = 'a'.repeat(40);
const candidate = 'b'.repeat(40);
const artifact = 'c'.repeat(64);
const liveArtifact = 'd'.repeat(64);
const liveVersion = '00000000-0000-4000-8000-000000000001';
const qa = { result:'pass', artifact, commit:candidate, actor:'qa-team',
  environment:'isolated', usedProductionData:false, browser:'pass',
  evidence:'https://github.com/gulingfeng365/xile-shop/issues/32#issuecomment-7' };
const standard = { issue:29, base, candidate, artifact, liveArtifact, liveVersion,
  rollbackVersion:liveVersion, developer:'dev-team', reviewer:'qa-team',
  risk:'low', productionData:false, irreversible:false, sharedInterface:false,
  requiresPhysicalDevice:false, qa };
const low = ['site/city2d.css'];
const medium = ['site/city2d.js'];
const verify = (data, files=low) => reviewRelease({...standard, ...data},files).disposition;

test('eligible isolated low risk means queue candidate only, never direct deployment',()=>{
 assert.equal(verify({}),'queue-candidate');
});
test('fails closed on exact-version mismatch, rollback mismatch and self-review',()=>{
 for(const d of [{artifact:liveArtifact},{rollbackVersion:null},{reviewer:'DEV-TEAM'},
 {qa:{...qa,commit:base}},{qa:{...qa,artifact:liveArtifact}},{qa:{...qa,actor:'other'}}])
  assert.equal(verify(d),'blocked');
});
test('production data, foreign evidence and missing data-risk declarations are rejected',()=>{
 for(const d of [{qa:{...qa,usedProductionData:true}},{qa:{...qa,evidence:'https://example.net'}},
  {qa:{...qa,environment:'production'}},{productionData:undefined},{requiresPhysicalDevice:undefined}])
  assert.equal(verify(d),'blocked');
});
test('medium browser QA and physical device requirements are enforced',()=>{
 assert.equal(verify({},medium),'blocked');
 assert.equal(verify({risk:'medium',qa:{...qa,browser:'not-run'}},medium),'blocked');
 assert.equal(verify({risk:'medium'},medium),'queue-candidate');
 assert.equal(verify({risk:'medium',requiresPhysicalDevice:true},medium),'blocked');
 assert.equal(verify({risk:'medium',requiresPhysicalDevice:true,qa:{...qa,device:'physical'}},medium),'queue-candidate');
});
test('identity, billing, deploy workflows and actual data always stay on manual gate',()=>{
 for(const p of ['site/_worker.js','site/wallet.mjs','.github/workflows/install.yml','tools/deploy-worker.mjs', 'database/schema.sql', 'site/xile-owned-inventory.mjs', 'development/society/storage.mjs', 'unknown-module.mjs']) {
  assert.equal(verify({},[p]),'blocked');
  assert.equal(verify({risk:'high'},[p]),'manual-owner-gate');
 }
 assert.equal(verify({risk:'critical',productionData:true},medium),'manual-owner-gate');
 assert.equal(verify({risk:'high',productionData:true},medium),'blocked');
 assert.equal(verify({risk:'high',sharedInterface:true},medium),'manual-owner-gate');
 assert.equal(verify({},[]),'blocked');
});

test('documentation-only records do not request a production release',()=>{
 assert.equal(verify({}, ['development/qa/PROCEDURE.md']), 'no-production-release');
});

test('document-only must not report successful intake with malformed metadata or an unrepresented data action',()=>{
 const doc=['development/qa/PROCEDURE.md'];
 for(const d of [{base:null},{reviewer:'DEV-TEAM'},{rollbackVersion:null},{risk:undefined},{productionData:true},{irreversible:true},{requiresPhysicalDevice:undefined}])
  assert.equal(verify(d,doc),'blocked');
 assert.equal(verify({},doc),'no-production-release');
});
test('a physical device evidence claim cannot silently replace explicit device requirement disclosure',()=>{
 const physical={...qa,device:'physical'};
 for(const v of [undefined,null,'false',0])
  assert.equal(verify({risk:'medium',requiresPhysicalDevice:v,qa:physical},medium),'blocked');
 assert.equal(verify({risk:'medium',requiresPhysicalDevice:true,qa:physical},medium),'queue-candidate');
});
test('unknown risk and data disclosures fail closed even in an explicitly reviewed lane',()=>{
 for(const v of [undefined,'critical-plus','high-risk',null])
  assert.equal(verify({risk:v}),'blocked');
 for(const flag of ['sharedInterface','productionData','irreversible'])
  assert.equal(verify({[flag]:null}),'blocked');
});

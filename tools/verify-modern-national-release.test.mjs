// Pure artifact evidence validation only: no game runtime or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {assertModernUploadEnvelope as upload,assertOfficialModernEntry as entry,assertCloudActiveModernVersion as cloudActive,assertCloudSourceProvenance as cloudSource,modernMain} from './verify-modern-national-release.mjs';
const revision='xl-map-02-05f56dbbb7a3b6f9ac5af2f9';
const origin='https://xn--fjqs1p.shop';
const names=[modernMain,'worker.js','world63-map296-runtime.mjs'];
const bundleFor=revision=>{const prefix='/world63-assets/national/'+revision+'/';return {pin:{revision},browser:{prefix,links:[prefix+'city2d.css?v=x',prefix+'city2d-build.css?v=x',prefix+'city2d.js?v=w63owner3-nation296']}}};
const bundle=bundleFor(revision),proof=upload({main_module:modernMain},names,bundle);
const version='bccfe4e4-ba4e-4e34-afdc-8765c4cdd642';
const evidence={pageUrl:origin+'/open-world',actualVersion:version,expectedVersion:version,activePercent:100,mapHeader:revision,bindingRevision:revision,scriptUrls:[proof.entryScript,'/world63-assets/city2d-entry-recovery.js?v=1']};
test('actual expected modern shape; pure guard grants no gameplay/production right',()=>{
 assert.equal(proof.entryScript,bundle.browser.links[2]);assert.equal(proof.officialQa,false);
 const accepted=entry(proof,evidence);assert.equal(accepted.modernEntryEvidenceAccepted,true);assert.equal(accepted.gameplayAccepted,false);assert.equal(accepted.releaseAuthorized,false)
});
test('wrong root module is rejected even when all correct files are present',()=>{
 assert.throws(()=>upload({main_module:'worker.js'},names,bundle),/main_module/);
 assert.throws(()=>upload({},names,bundle),/main_module/);
 assert.throws(()=>upload({main_module:modernMain},names.slice(0,2),bundle),/module names/);
 assert.throws(()=>upload({main_module:modernMain},[...names,modernMain],bundle),/module names/)
});
test('future signed revision accepted, inconsistent links rejected',()=>{
 const future=bundleFor('xl-map-03-1234567890abcdef1234567890abcdef');
 assert.equal(upload({main_module:modernMain},names,future).revision,future.pin.revision);
 assert.throws(()=>upload({main_module:modernMain},names,{...bundle,browser:{...bundle.browser,prefix:'/world63-assets/'}}),/revision\/prefix/);
 assert.throws(()=>upload({main_module:modernMain},names,{...bundle,browser:{...bundle.browser,links:['/world63-assets/city2d.js?v=legacy']}}),/modern game entry/)
});
test('legacy evidence and wrong host/version/pin cannot pass',()=>{
 for(const patch of [{scriptUrls:['/world63-assets/city2d.js?v=legacy']},{scriptUrls:[proof.entryScript,'/world63-assets/city2d.js?v=legacy']},{pageUrl:'https://qa6.xn--fjqs1p.shop/open-world'},{activePercent:99},{actualVersion:'11111111-1111-1111-1111-111111111111'},{mapHeader:undefined},{bindingRevision:'old'}])assert.throws(()=>entry(proof,{...evidence,...patch}))
});

const activeR1262='7db2dd30-0db7-45de-b030-d7ce558401c9';
const failedR1261='a8595296-7b5f-4a68-b969-e3cae7327c7a';
const oldR1260='8403e42f-dbdc-4eb3-81d8-2af93ff4113c';
const deployment={id:'650a8e3d-0ad6-4b1a-8c87-72e1a67d4c61',versions:[{version_id:activeR1262,percentage:100}]};
const current={expectedVersion:activeR1262,deployment,modernVersion:{id:activeR1262,main_module:modernMain},latestVersion:{id:activeR1262},latestVersionAfter:{id:activeR1262},sourceVersion:activeR1262,sourceMethod:'latest-content-v2'};
test('R1262 actual modern entry provenance accepted, legacy or omitted main rejected',()=>{
 assert.equal(cloudActive(current).verifiedMain,modernMain);
 assert.equal(cloudSource(current).exactSourceVersion,activeR1262);
 assert.throws(()=>cloudSource({...current,latestVersionAfter:{id:failedR1261}}),/active\/latest mismatch/);
 assert.throws(()=>cloudSource({...current,latestVersionAfter:null}),/active\/latest mismatch/);
 assert.throws(()=>cloudActive({...current,modernVersion:{id:activeR1262,main_module:'worker.js'}}),/main_module/);
 assert.throws(()=>cloudActive({...current,modernVersion:{id:activeR1262}}),/main_module/);
 assert.throws(()=>cloudActive({...current,modernVersion:{id:failedR1261,main_module:modernMain}}),/main_module/);
 assert.throws(()=>cloudActive({...current,deployment:{...deployment,versions:[{version_id:activeR1262,percentage:99}]}}),/100%/);
});
test('rollback source must be immutable active version, not last upload content',()=>{
 const rollback={...current,expectedVersion:oldR1260,deployment:{id:'551736a2-f61c-4b00-9c28-5e52539ab9ef',versions:[{version_id:oldR1260,percentage:100}]},modernVersion:{id:oldR1260,main_module:modernMain},sourceVersion:oldR1260,latestVersion:{id:failedR1261}};
 assert.throws(()=>cloudSource(rollback),/active\/latest mismatch/);
 assert.throws(()=>cloudSource({...rollback,sourceMethod:'immutable-version-modules',sourceVersion:failedR1261}),/source must match active/);
 assert.equal(cloudSource({...rollback,sourceMethod:'immutable-version-modules'}).verifiedVersion,oldR1260);
});

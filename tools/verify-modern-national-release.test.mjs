// Pure artifact evidence validation only: no game runtime or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {assertModernUploadEnvelope as upload,assertOfficialModernEntry as entry,modernMain} from './verify-modern-national-release.mjs';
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

import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {verifyResidentialCurbEvidence} from './residential-curb-native-contact-evidence.mjs';
const root=new URL('./evidence/residential-curb-native-contact-v1/',import.meta.url);
const raw=readFileSync(new URL('manifest.json',root),'utf8'),m=JSON.parse(raw);
const parts=m.stateParts.map(p=>({state:p.state,content:readFileSync(new URL(p.file,root),'utf8')}));
test('actual original nationwide physical contact evidence, no formal rights',()=>{
 const {rows,totals}=verifyResidentialCurbEvidence(raw,parts);
 assert.equal(rows.length,296);assert.equal(totals.bays,10011446);
 assert.equal(m.fleet.nonfit[0].id,53);
});
test('reject changed source packet, unverified district and fake formal title',()=>{
 const wrong=structuredClone(parts);wrong[0].content+=' ';assert.throws(()=>verifyResidentialCurbEvidence(raw,wrong));
 const bad=structuredClone(m);bad.actualNativeAssetPins['city2d-rebuild-ground.js']='x';assert.throws(()=>verifyResidentialCurbEvidence(JSON.stringify(bad),parts));
 const rights=structuredClone(m);rights.formalWriteAuthorized=true;assert.throws(()=>verifyResidentialCurbEvidence(JSON.stringify(rights),parts));
});

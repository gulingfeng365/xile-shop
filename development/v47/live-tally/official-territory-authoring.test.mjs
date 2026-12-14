// Offline, no production writes: node official-territory-authoring.test.mjs /path/to/owner-approval-v0.2.json
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as e from './chamber-directory.mjs';
import * as a from './official-territory-authoring.mjs';
const approval=JSON.parse(await readFile(process.argv[2],'utf8'));
const cfg={source:approval,revision:'electoral-2026-v1',version:1,fromWorldMs:20000};
const p=await a.prepareOwnerReviewedTerritories(cfg);
assert.equal(p.status,'unsigned-not-for-activation');assert.equal(p.root,await e.territoryManifestRoot(p.manifest));assert.equal(p.manifest.units.length,372);assert.deepEqual(p.counts,{federal:1,state:12,city:63,district:296});assert.equal(p.manifest.units.find(x=>x.id==='YD').tier,'federal');assert.equal(p.root,(await a.prepareOwnerReviewedTerritories(cfg)).root);
const clone=structuredClone(approval);clone.rows[1].name+='（改）';await assert.rejects(a.prepareOwnerReviewedTerritories({...cfg,source:clone}),/source-digest-mismatch/);await assert.rejects(a.prepareOwnerReviewedTerritories({...cfg,fromWorldMs:undefined}),/bad-official-territory-manifest/);
const hex=a=>Buffer.from(a).toString('hex'),now=20000;
const keys=[], approvals=[];
for(const [i,role] of p.signerRoles.entries()){const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);const keyId='fixture-key-'+i;keys.push({role,officialId:'fixture-'+i,keyId,publicKey:hex(await crypto.subtle.exportKey('raw',key.publicKey)),notBeforeUtcMs:1,notAfterUtcMs:90000,revokedAtUtcMs:null});const t={revision:p.manifest.revision,root:p.root,role,keyId,signedAtUtcMs:now};approvals.push([role,keyId,now,hex(await crypto.subtle.sign('Ed25519',key.privateKey,e.territoryApprovalBytes(t)))]);}
const row={revision:p.manifest.revision,version_no:p.manifest.version,root:p.root,manifest_json:JSON.stringify(p.manifest),approvals_json:'[]'};
const db={prepare:()=>({bind:()=>({first:async()=>row})})};
const live=()=>e.createChamberTerritoryDirectory({db,approvalKeys:keys,readServerUtcMs:async()=>now});
const req={revision:p.manifest.revision,expectedRoot:p.root,frozenWorldMs:p.manifest.fromWorldMs};
await assert.rejects(live().read(req),/missing-territory-approvals/);row.approvals_json=JSON.stringify(approvals);assert.equal((await live().read(req)).readTerritory('federal','YD').official,true);await assert.rejects(live().read({...req,frozenWorldMs:19999}),/manifest-mismatch/);keys[1].officialId=keys[0].officialId;await assert.rejects(live().read(req),/unverified-territory-approval/);
console.log(JSON.stringify({unsigned:true,verifiedFixture:true,units:p.manifest.units.length,assertions:12,exampleRoot:p.root}));

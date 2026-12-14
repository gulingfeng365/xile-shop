import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createChamberTerritoryDirectory,territoryApprovalBytes} from './chamber-directory.mjs';
import {createNationalTerritoryTable,prepareNationalTerritoryDraft} from './national-territory-table.mjs';
globalThis.crypto??=webcrypto;

const real=1797246000123,game=1800000000000;
const hex=a=>Buffer.from(a).toString('hex');
const manifest={format:'xile-official-territory-directory/1',revision:'test-rev-1',version:1,
 basisDigest:'a'.repeat(64),fromWorldMs:game-1000,untilWorldMs:game+1000,units:[
  {id:'test-district',tier:'district',parentId:'test-city'},
  {id:'test-city',tier:'city',parentId:'test-state'},
  {id:'test-federation',tier:'federal',parentId:null},
  {id:'test-state',tier:'state',parentId:'test-federation'},
 ]};

async function fixture(){
 const draft=await prepareNationalTerritoryDraft(manifest);
 const pin={revision:manifest.revision,expectedRoot:draft.root,frozenWorldMs:game};
 const approvalKeys=[],approvals=[];
 for(const role of ['territory-registrar','election-auditor']){
  const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const keyId='test-key-'+role,signedAtUtcMs=real-4321;
  const payload=territoryApprovalBytes({revision:pin.revision,root:pin.expectedRoot,role,keyId,signedAtUtcMs});
  const signature=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,payload));
  approvals.push([role,keyId,signedAtUtcMs,signature]);
  approvalKeys.push({keyId,officialId:'test-actor-'+role,role,publicKey:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),
    notBeforeUtcMs:real-5000,notAfterUtcMs:real+5000,revokedAtUtcMs:null});
 }
 const row={revision:pin.revision,version_no:manifest.version,root:pin.expectedRoot,manifest_json:JSON.stringify(draft.manifest),approvals_json:JSON.stringify(approvals)};
 let reads=0;
 const db={prepare(query){
  assert.match(query,/^SELECT /);
  return {bind(id){assert.equal(id,row.revision);return {async first(){reads++;return {...row};}};}};
 }};
 const directory=createChamberTerritoryDirectory({db,approvalKeys,readServerUtcMs:async()=>real});
 return {row,directory,pin,approvals,reads:()=>reads};
}

test('reads real signed synthetic directory, gives four tier rows with scoped lineage',async()=>{
 const x=await fixture();
 const t=createNationalTerritoryTable({directory:x.directory,readApprovedPin:async()=>x.pin});
 const view=await t.snapshot();
 assert.equal(view.status,'official');assert.equal(view.asOfWorldMs,game);
 assert.deepEqual(view.rows.map(r=>r.tier),['federal','state','city','district']);
 assert.deepEqual(view.rows.at(-1).lineage,['test-federation','test-state','test-city','test-district']);
 assert.equal(view.rows.at(-1).level,'区');assert.ok(Object.isFrozen(view.rows.at(-1).lineage));
 const scope=await t.resolveScope({id:'test-city',tier:'city'});
 assert.equal(scope.id,'test-city');assert.equal(scope.directoryRoot,x.pin.expectedRoot);
 assert.equal(await t.resolveScope({id:'test-city',tier:'district'}),null);
 const r=await t.handle(new Request('https://invalid.test/registry?revision=caller-untrusted'));
 assert.equal(r.status,200);
 assert.equal(r.headers.get('cache-control'),'no-store');
 const body=await r.text();assert.doesNotMatch(body,/signature|publicKey|test-key-/);
 assert.equal(JSON.parse(body).revision,x.pin.revision);
 const html=await t.handle(new Request('https://invalid.test/registry',{headers:{Accept:'text/html'}}));
 assert.match(html.headers.get('content-type'),/^text\/html/);
 assert.match(await html.text(),/<th scope="row">test-district<\/th>/);
});
test('an unpublished registry is truthfully empty without querying or inferring any fallback',async()=>{
 const x=await fixture();
 const t=createNationalTerritoryTable({directory:x.directory,readApprovedPin:async()=>null});
 const r=await t.handle(new Request('https://invalid.test/registry?revision=test-rev-1'));
 assert.deepEqual(await r.json(),{title:'全国政区表',status:'awaiting-official-directory',revision:null,version:null,asOfWorldMs:null,rows:[]});
 assert.equal(await t.resolveScope({id:'test-city',tier:'city'}),null);
 assert.equal(x.reads(),0);
 const post=await t.handle(new Request('https://invalid.test/registry',{method:'POST',body:'{}'}));
 assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');assert.equal(x.reads(),0);
 const head=await t.handle(new Request('https://invalid.test/registry',{method:'HEAD'}));
 assert.equal(head.status,200);assert.equal(await head.text(),'');
});
test('rejects unsigned, altered or expired records instead of publishing partial rows',async()=>{
 const x=await fixture();
 const t=createNationalTerritoryTable({directory:x.directory,readApprovedPin:async()=>x.pin});
 const original=x.row.approvals_json;
 x.row.approvals_json=JSON.stringify(x.approvals.slice(0,1));
 let r=await t.handle(new Request('https://invalid.test/registry'));
 assert.equal(r.status,503);assert.equal((await r.json()).status,'directory-unavailable');
 x.row.approvals_json=original;
 x.row.manifest_json=x.row.manifest_json.replace('test-city','other-city');
 await assert.rejects(t.snapshot(),/territory/);
 const y=await fixture();
 const bad=createNationalTerritoryTable({directory:y.directory,readApprovedPin:async()=>({...y.pin,frozenWorldMs:game+1000})});
 r=await bad.handle(new Request('https://invalid.test/registry'));assert.equal(r.status,503);
});
test('draft validator canonicalizes without activating; broken hierarchy is rejected',async()=>{
 const d=await prepareNationalTerritoryDraft(manifest);
 assert.equal(d.status,'unsigned-draft');assert.match(d.root,/^[0-9a-f]{64}$/);
 const sorted=await prepareNationalTerritoryDraft({...manifest,units:[...manifest.units].reverse()});
 assert.equal(d.root,sorted.root);
 await assert.rejects(prepareNationalTerritoryDraft({...manifest,units:manifest.units.map(u=>u.id==='test-city'?{...u,parentId:'test-federation'}:u)}),/invalid-territory-parent-chain/);
 await assert.rejects(prepareNationalTerritoryDraft({...manifest,units:[...manifest.units,{...manifest.units[0]}]}),/invalid-or-duplicate-territory-unit/);
});

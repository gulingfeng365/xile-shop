import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {composeQaHelmetPacked,restoreQaHelmetPacked,existing,bindingAnchors,reviewedRailPostAction} from './compose-world63-g10-qa-helmet-packed.mjs';
import {priorGate,nextGate} from './compose-world63-g10-qa-police-caller5.mjs';
import {armorTiers} from '../site/city2d-gear-catalog.js';
import {sceneVitals} from '../development/society/player-scene-condition.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const domain=read('../development/society/world63-qa-helmet-domain.mjs'),outer=read('../development/society/world63-qa-helmet-write-gate.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
const fixture=g=>[g,...bindingAnchors,...existing,'unaltered-other-workspace-byte'].join('\n');
test('current old approved gate and QA5 successor each byte exact, original namespace and asset/clock bindings preserved',async()=>{
 for(const gate of [priorGate,nextGate]){
  const main=fixture(gate),p=await composeQaHelmetPacked(main,sha(main),domain,outer);
  assert.equal(p.restoredExact,true);assert.equal(p.anchors,8);assert.equal(p.bindingChanges,0);assert.equal(p.oldPoliceGateSha,sha(gate));
  assert.equal(await restoreQaHelmetPacked(p.main,p.candidateSha,sha(main),domain,outer),main);
  const start=p.main.indexOf('\nlet __g10QaHelmetCache;'),end=p.main.indexOf(existing[0].split('\n')[0],start);
  assert.ok(start>=0&&end>start);
  const fn=new Function('V3','N1','hh',p.main.slice(start,end)+'\nreturn __g10QaHelmetGate();');
  const h=fn(armorTiers,sceneVitals,18000),r=new Request('https://qa1.xn--fjqs1p.shop/api/world/world63/society',{method:'POST'});
  assert.equal((await h.gateQaHelmetWrite(r,{},()=>null)).allowed,false);
  assert.equal((await h.gateQaHelmetWrite(r,{WORLD63_QA_ARMOR_ACTIVE:'owner-approved-qa-helmet-v1',WORLD63_QA_POLICE_ACTIVE:'owner-approved-qa-police-caller5-v1',XILE_OWNER_UID:'fixture'},()=>null)).allowed,false);
 }
});
test('changed source, old gateway closure, dependency anchor, missing/duplicate owner or native CAS wiring all fail closed',async()=>{
 const main=fixture(nextGate);
 await assert.rejects(composeQaHelmetPacked(main,'0'.repeat(64),domain,outer));
 await assert.rejects(composeQaHelmetPacked(main,sha(main),domain+'\n',outer));
 await assert.rejects(composeQaHelmetPacked(main,sha(main),domain,outer+'\n'));
 const corrupted=main.replace('owner-approved-qa-police-caller5-v1','unreviewed-scope');
 await assert.rejects(composeQaHelmetPacked(corrupted,sha(corrupted),domain,outer));
 for(const a of [...bindingAnchors,...existing]){
  for(const bad of [main.replace(a,'changed-binding'),main+'\n'+a])await assert.rejects(composeQaHelmetPacked(bad,sha(bad),domain,outer));
 }
});

test('exact reviewed R771 rail commit remains in the native action order; any partial or duplicate variant rejects',async()=>{
 const main=fixture(nextGate).replace(existing[4],reviewedRailPostAction.prior),p=await composeQaHelmetPacked(main,sha(main),domain,outer);
 assert.equal(p.main.split('__g10Rail58Commit(h.people[t],n,__g10R58Binding),').length-1,1);
 assert.ok(p.main.includes(reviewedRailPostAction.next));assert.equal(await restoreQaHelmetPacked(p.main,p.candidateSha,sha(main),domain,outer),main);
 for(const changed of [main.replace('__g10Rail58Commit(h.people[t],n,__g10R58Binding),','newCall(),'),main+'\n'+existing[4],main+'\n'+reviewedRailPostAction.prior]){
  await assert.rejects(composeQaHelmetPacked(changed,sha(changed),domain,outer))
 }
});

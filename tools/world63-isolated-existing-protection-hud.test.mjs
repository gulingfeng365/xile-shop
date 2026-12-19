import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {readState,writeState} from '../development/society/storage.mjs';
import {readWorld63CounterProof,planWorld63ProtectionCounter} from '../development/society/world63-protection-counter.mjs';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {readExistingProtectionHud} from '../development/society/world63-isolated-existing-protection-hud.mjs';
import {bindWornProtection} from '../site/city2d-scene-condition.js';

const source=readFileSync(new URL('./world63-protection-counter.test.mjs',import.meta.url),'utf8');
const start=source.indexOf("const uid='native-fixture-uid'"),end=source.indexOf('\n\ntest(',start);
assert.ok(start>=0&&end>start);
const f=Function('DatabaseSync','readFileSync','writeState','readWorld63CounterProof','testURL',
 source.slice(start,end).replaceAll('import.meta.url','testURL')+
 ';return {uid,other,epochKey,vest,helmet,context,command,setup,savePlan,saveActor};'
)(DatabaseSync,readFileSync,writeState,readWorld63CounterProof,import.meta.url);
const target=r=>({uid:f.uid,cid:r.state.people[f.uid].cid,generation:r.state.people[f.uid].generation,
 worldScope:f.context(r).worldScope,epochKey:f.epochKey,worldVersion:r.version});
const present=(r,active=target(r),flag=true)=>readExistingProtectionHud({...r,epochKey:f.epochKey},active,{enabled:flag,worldMs:1500});
async function persisted(t){
 const box=f.setup();t.after(()=>box.sql.close());
 let r=await readState(box.db);
 for(const [slot,instance] of [['vest',f.vest],['helmet',f.helmet]]){
  const grant=planWorld63ProtectionCounter(f.context(r),f.command('borrow',instance,'existing-borrow-'+slot));
  assert.ok(grant.ok);
  f.savePlan(box,r,grant);r=await readState(box.db);
  const request='existing-wear-'+slot;
  const authorized=await buildWorld63ProtectionAuthorization({readIssuedProtection:q=>readWorld63CounterProof({...r,epochKey:f.epochKey},q)})(
   {...f.context(r),actor:r.state.people[f.uid]},{op:'equip',slot,instance,request,ifVersion:r.version});
  assert.equal(authorized.changed,true);
  f.saveActor(box,r,authorized.actor,request);r=await readState(box.db);
 }
 return {box,r};
}
test('already-issued two independent persisted slots; obsolete CID in one must not add its shield or hide the other',async t=>{
 const {box,r}=await persisted(t),baseline=present(r),current=target(r);
 assert.deepEqual(baseline,{sceneCondition:{health:{value:100,max:100},shield:{value:90,max:90},swimTrained:false,
  protection:{value:60,max:60}},slots:{helmet:'verified',vest:'verified'},legacy:'none'});
 const r0=JSON.stringify(r.state),stock=r.state.privateProtectionCounters;
 const old=stock[1].stock[f.vest],switched={...stock,1:{...stock[1],stock:{...stock[1].stock,
  [f.vest]:{...old,holder:{...old.holder,cid:'archived-life-cid'}}}}};
 box.commit({...r.state,privateProtectionCounters:switched},
  {actor:'',request:'fixture-source-obsolete',command:'fixture-only-changed-holder',delta:0,version:r.version+1},r.previous);
 const latest=await readState(box.db),stockBefore=JSON.stringify(latest.state);
 const shown=present(latest);
 assert.deepEqual(shown,{sceneCondition:{health:{value:100,max:100},shield:{value:44,max:44},swimTrained:false,
  protection:{value:14,max:14}},slots:{helmet:'verified',vest:'unknown'},legacy:'none'});
 assert.equal(present(latest,current),null,'old world version cannot reconstruct ghost protection');
 const label={textContent:'',hidden:true};
 bindWornProtection(label).update({me:{sceneCondition:shown.sceneCondition}},target(latest).worldScope);
 assert.equal(label.textContent,'已穿戴防具 · 耐久 14/14');
 assert.deepEqual(latest.state.people[f.uid],r.state.people[f.uid],'old worn slots and asset custody still saved');
 assert.equal(JSON.stringify(latest.state),stockBefore);
 assert.equal(JSON.stringify(r.state),r0);
});
test('archived ambiguous ownership stays unknown; never double-count a legacy row or write a replacement',async t=>{
 const {box,r}=await persisted(t),a=r.state.people[f.uid],old={key:'fixture-old-wear',durability:43,max:50};
 const conflicting={...r,state:{...r.state,people:{...r.state.people,[f.uid]:{...a,vitals:{...a.vitals,protection:old}}}}};
 const both=present(conflicting);
 assert.deepEqual(both.sceneCondition.shield,{value:90,max:90});
 assert.equal(both.legacy,'unknown');
 const legacyOnly={...conflicting,state:{...r.state,people:{...r.state.people,[f.uid]:{...a,vitals:{protection:old,natural:5}}}}};
 const display=present(legacyOnly);
 assert.deepEqual(display,{sceneCondition:{health:{value:100,max:100},shield:{value:5,max:30},swimTrained:false},
  slots:{helmet:'unknown',vest:'unknown'},legacy:'unknown'});
 assert.equal(present(r,target(r),false),null);
 assert.equal(present(r,{...target(r),cid:'archived-life-cid'}),null);
 const after=await readState(box.db);
 assert.equal(after.version,r.version);
 assert.deepEqual(after.state,r.state);
});

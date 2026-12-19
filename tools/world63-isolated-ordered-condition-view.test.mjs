import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {readState,writeState} from '../development/society/storage.mjs';
import {readWorld63CounterProof,planWorld63ProtectionCounter} from '../development/society/world63-protection-counter.mjs';
import {buildWorld63ProtectionAuthorization} from '../development/society/world63-protection-authorization.mjs';
import {readExistingProtectionHud} from '../development/society/world63-isolated-existing-protection-hud.mjs';
import {createIsolatedOrderedConditionView} from '../development/society/world63-isolated-ordered-condition-view.mjs';
import {bindSceneCondition,bindWornProtection} from '../site/city2d-scene-condition.js';

const source=readFileSync(new URL('./world63-isolated-existing-protection-hud.test.mjs',import.meta.url),'utf8');
const start=source.indexOf('const source='),end=source.indexOf('\ntest(',start);
assert.ok(start>=0&&end>start);
const {f,present,target,persisted}=Function('DatabaseSync','readFileSync','writeState','readState','readWorld63CounterProof',
 'planWorld63ProtectionCounter','buildWorld63ProtectionAuthorization','readExistingProtectionHud','assert','testURL',
 source.slice(start,end).replace(/(?<!['"])import\.meta\.url(?!['"])/g,'testURL')+';return {f,present,target,persisted};')(
 DatabaseSync,readFileSync,writeState,readState,readWorld63CounterProof,planWorld63ProtectionCounter,
 buildWorld63ProtectionAuthorization,readExistingProtectionHud,assert,import.meta.url);

const owner=Object.freeze({});
function panel(){
 const rows=['health','shield','protection'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,parentElement,count};
 });
 const hud={hidden:true,querySelectorAll:()=>rows,querySelector:()=>null};
 return {hud,paint:bindSceneCondition(hud),labels:()=>rows.map(r=>r.count.textContent)};
}
const shape=(r,id,base,gear=present(r))=>({
 source:'isolated-current-avatar-condition-v1',status:'committed',active:id,revision:r.version,current:base,
 worn:{source:'isolated-current-issued-slots-v1',active:id,revision:r.version,projection:gear}
});
const base=(hp,natural=5)=>({health:{value:hp,max:100},naturalShield:{value:natural,max:30},swimTrained:false});
test('new same-life health snapshots never resurrect old worn text; role switches clear before later input',async t=>{
 const {box,r}=await persisted(t),current=target(r);
 const id={worldEpoch:current.epochKey,scope:current.worldScope,session:'fixture-view-session',
  cid:current.cid,generation:current.generation};
 const ui=panel(),worn={hidden:true,textContent:''},backpack=bindWornProtection(worn),calls=[];
 const client=createIsolatedOrderedConditionView({owner,render:condition=>{
  calls.push(condition);ui.paint(condition);backpack.update(condition?{me:{sceneCondition:condition}}:null,id.scope);
 }});
 client.activate(owner,id);
 const first=shape(r,id,base(100,30));
 assert.equal(client.receive(owner,first).accepted,true);
 assert.deepEqual(ui.labels(),['100/100','90/90','60/60']);
 const stock=r.state.privateProtectionCounters,vest=stock[1].stock[f.vest];
 const staleVest={...stock,1:{...stock[1],stock:{...stock[1].stock,[f.vest]:{...vest,holder:{...vest.holder,cid:'fixture-old-cid'}}}}};
 const a=r.state.people[f.uid];
 box.commit({...r.state,people:{...r.state.people,[f.uid]:{...a,health:9,vitals:{...a.vitals,natural:5}}},
  privateProtectionCounters:staleVest},
  {actor:'',request:'fixture-order-version2',command:'fixture-resource-state',delta:0,version:r.version+1},r.previous);
 const second=await readState(box.db);
 const moderate=shape(second,id,base(9));
 assert.equal(client.receive(owner,moderate).accepted,true);
 assert.deepEqual(ui.labels(),['9/100','19/44','14/14']);
 assert.equal(worn.textContent,'已穿戴防具 · 耐久 14/14');
 f.saveActor(box,second,{...second.state.people[f.uid],health:50},'fixture-care-snapshot-only');
 const healed=await readState(box.db),snapshot=JSON.stringify(healed.state);
 const practice={...shape(healed,id,base(99)),source:'isolated-swim-practice-receipt-v1',revision:999};
 assert.equal(client.receive(owner,practice).mode,'unrecognized-source');
 const premature={...shape(healed,id,base(50)),worn:first.worn};
 assert.equal(client.receive(owner,premature).accepted,true);
 assert.deepEqual(ui.labels(),['50/100','5/30','']);
 assert.equal(worn.hidden,true);
 assert.equal(client.receive(owner,shape(healed,id,base(50))).mode,'not-newer','same-cut correction cannot splice gear');
 assert.equal(client.receive(owner,first).mode,'not-newer');
 assert.deepEqual(ui.labels(),['50/100','5/30','']);
 assert.equal(JSON.stringify((await readState(box.db)).state),snapshot);
 client.activate(owner,{...id,cid:'fixture-successor-cid',generation:id.generation+1});
 assert.equal(ui.hud.hidden,true);assert.equal(worn.hidden,true);
 assert.equal(client.receive(owner,moderate).mode,'different-life');
 assert.equal(ui.hud.hidden,true);assert.equal(calls.at(-1),null);
});

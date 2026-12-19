import assert from 'node:assert/strict';
import test from 'node:test';
import {bindSceneCondition,bindWornProtection} from '../site/city2d-scene-condition.js';
import {readExistingProtectionHud} from '../development/society/world63-isolated-existing-protection-hud.mjs';
import {readWorld63CounterProof} from '../development/society/world63-protection-counter.mjs';

// Exact GET-only projection functions extracted from the pinned live R139
// Worker (f6a3cf84, raw f35abb64860adbf3fb76734ce65de8728174b59441fdbdf8020db89676c6aec9).
// This is isolated arithmetic and shape verification, not an authenticated GET.
const exact="var h1=(e,t,n)=>Number.isSafeInteger(e)&&e>=t&&e<=n;function zc(e){let t=h1(e.fitness,0,100)?e.fitness:50,n=20+Math.floor(t/5),o=e.vitals,r=o?.protection,i=typeof r?.key==\"string\"&&r.key.length>0&&h1(r.max,1,100)&&h1(r.durability,0,r.max)?r:null,s=e.health===void 0?100:h1(e.health,0,100)?e.health:null,a=o?.natural===void 0?n:h1(o.natural,0,40)?Math.min(o.natural,n):null;return{health:s,natural:a,naturalMax:n,protection:i}}function Uc(e){return h1(e,1,100)?e===1?\"requires-care\":e<=40?\"major\":e<100?\"minor\":\"none\":null}function Bo(e,t){let{health:n,natural:o,naturalMax:r,protection:i}=zc(e),s=o===null?null:{value:o+(i?.durability??0),max:r+(i?.max??0)},a=e.swimming,A=e.generation??1,l=typeof e.cid==\"string\"&&e.cid.length>0&&a?.actorCid===e.cid&&a.generation===A&&a.trained===!0&&h1(t,0,Number.MAX_SAFE_INTEGER)&&h1(a.certifiedAt,0,t),c=e.incident?.stage===\"dead\"||e.lifeStatus===\"deceased\"||e.deceased===!0?null:Uc(e.health);return{health:n===null?null:{value:n,max:100},shield:s,swimTrained:l,...c&&c!==\"none\"?{injury:c}:{},...i?{protection:{value:i.durability,max:i.max}}:{}}}function Ul(e,t){let{leasedHomeBuild:n,privatePaidShifts:o,serverDrive:r,vitals:i,swimming:s,lakeExposure:a,sceneHazard:A,verifiedNeighborRelationships:l,incomingGift:c,outgoingGift:f,loanOfferIn:m,loanOfferOut:u,loanEscrow:d,loanCustody:g,cultureDrafts:h,cultureDraftSequence:p,cultureSaved:x,farmTrial:b,policeCall:w,offer:y,...G}=e;G.sceneCondition=Bo(e,t),y&&(G.offer={id:y.id,item:y.item,price:y.price});let H=Object.fromEntries(Object.entries(l??{}).filter(([,B])=>B?.dimensions?.reliability>=6).map(([B])=>[B,!0]));return Object.keys(H).length?{...G,reliableStreetContacts:H}:G}";
const project=Function(exact+';return Ul')();

test('R139 legacy shield and backpack fallback read retain display compatibility, never confer slot custody',()=>{
 const uid='fixture-old-owner',cid='fixture-old-native-cid',generation=2,epochKey='fixture-old-world',version=9,scope='a'.repeat(64);
 const legacy={cid,generation,health:82,fitness:50,vitals:{natural:8,protection:{key:'private-legacy-piece',durability:12,max:22}}};
 const another={cid:'other-fixture-cid',generation:1};
 const display=project(legacy,1500);
 const expected={health:{value:82,max:100},shield:{value:20,max:52},swimTrained:false,injury:'minor',
  protection:{value:12,max:22}};
 assert.deepEqual(display.sceneCondition,expected);
 assert.equal(Object.hasOwn(display,'vitals'),false);
 assert.equal(Object.hasOwn(display.sceneCondition,'protectionSlots'),false);
 assert.doesNotMatch(JSON.stringify(display),/private-legacy-piece|instanceId|issuerRevision|worldVersion|owner/);
 // Before/rollback R139 can read an old numeric aggregate, even when the
 // loadout is absent or the actor is historic. These are visible readings only.
 const historic=project({health:82,fitness:50,vitals:legacy.vitals},1500);
 assert.deepEqual(historic.sceneCondition,expected);
 const meters=['health','shield'].map(vital=>{
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  return {dataset:{vital},value:0,max:1,count,parentElement};
 });
 const hud=bindSceneCondition({hidden:true,querySelectorAll:()=>meters,querySelector:()=>null});
 const pack={hidden:true,textContent:''},fallback=bindWornProtection(pack);
 hud(historic.sceneCondition);fallback.update({me:historic},scope);
 assert.deepEqual(meters.map(x=>x.count.textContent),['82/100','20/52']);
 assert.equal(pack.textContent,'已穿戴防具 · 耐久 12/22');

 const world={state:{format:2,people:{[uid]:legacy,other:another}},version,epochKey};
 const actor={uid,cid,generation,worldScope:scope,epochKey,worldVersion:version};
 assert.deepEqual(readExistingProtectionHud(world,actor,{enabled:true,worldMs:1500}),{
  sceneCondition:{health:{value:82,max:100},shield:{value:8,max:30},swimTrained:false,injury:'minor'},
  slots:{helmet:'unknown',vest:'unknown'},legacy:'unknown'});
 const id='kit-1-false-claim';
 const slotClaim={...legacy,vitals:{...legacy.vitals,protectionSlots:{cid,generation,slots:{helmet:{
  id:'helmet-grade-1',instanceId:id,durability:6}}},protectionWear:{
  uid,cid,generation,worldScope:scope,items:{[id]:{id:'helmet-grade-1',issuerRevision:1,remaining:6}}}}};
 assert.deepEqual(project(slotClaim,1500).sceneCondition,expected,'old Worker never reads candidate slot values');
 const legacyClaimed={...world,state:{...world.state,people:{...world.state.people,[uid]:slotClaim}}};
 assert.equal(readWorld63CounterProof(legacyClaimed,{uid,cid,generation,worldScope:scope,version,instance:id}),null);
 const strictly=readExistingProtectionHud(legacyClaimed,actor,{enabled:true,worldMs:1500});
 assert.deepEqual(strictly.slots,{helmet:'unknown',vest:'not-worn'});
 assert.deepEqual(strictly.sceneCondition.shield,{value:8,max:30});
 assert.equal(strictly.sceneCondition.protection,undefined);
 assert.equal(readExistingProtectionHud(legacyClaimed,actor,{worldMs:1500}),null);
});

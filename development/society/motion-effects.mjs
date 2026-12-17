import {applyVerifiedInjury} from './structured-injuries.mjs';
import {planAssetWear} from './asset-wear.mjs';

// Private application to the motion adapter's isolated snapshot. The server's
// frame verifier must bind the subject CID, protection and actual item instance.
// There is deliberately no HTTP call, coordinate, payment or author override.
const binding=(state,target)=>{
 if(target?.type==='player'&&typeof target.id==='string'&&Object.hasOwn(state.people??{},target.id))return state.people[target.id];
 if(target?.type==='npc'&&Number.isSafeInteger(target.id)&&target.id>=0&&Object.hasOwn(state.npcs??[],target.id))return state.npcs[target.id];
 return null;
};
const fail=code=>({ok:false,code});
const bindGear=(actor,key)=>Object.hasOwn(actor.durableGear??{},key)?actor.durableGear[key]:null;

export function applyMotionEffects(state,frame){
 if(!Array.isArray(frame?.effects)||!frame.effects.length||frame.effects.length>10)return fail('empty-or-overwide');
 const seen=new Set();
 const mark=key=>{if(seen.has(key))return false;seen.add(key);return true};
 const clock={worldMs:frame.worldMs,revision:frame.revision,paused:false,rate:50};
 let changes=0;
 const wear=(actor,role,kind,key,points,source)=>{
  if(!mark('asset:'+key))return fail('duplicate-asset-effect');
  const record=role==='vehicle'?actor.caravan:role==='gear'?bindGear(actor,key):null;
  if(!record||record.wearKey!==key)return fail('asset-not-bound');
  const changed=planAssetWear(record,{eventId:frame.eventId,worldMs:frame.worldMs,actorCid:actor.cid,
   scope:'world63',source,kind,assetKind:role,assetId:key,expectedRevision:record.wearRevision,points},{clock});
  if(!changed.ok||changed.debit)return fail(changed.reason??'repair-in-motion');
  if(role==='vehicle')actor.caravan=changed.record;
  else actor.durableGear[key]=changed.record;
  changes++;
  return {ok:true};
 };
 for(const e of frame.effects){
  const actor=binding(state,e.target);
  if(!actor||typeof actor.cid!=='string'||actor.cid!==e.actorCid)return fail('identity-not-current');
  if(e.type==='injury'){
   if(!mark('injury:'+actor.cid))return fail('duplicate-injury-effect');
   const damage=applyVerifiedInjury(actor,{eventId:frame.eventId,worldMs:frame.worldMs,actorCid:actor.cid,
    scope:'world63',source:e.source,kind:e.kind},{expectedCid:actor.cid,protectedRole:actor.protectedRole});
   // Protected characters keep the no-injury rule. Other certified effects
   // (e.g. vehicle wear) may still commit without an injury for that subject.
   if(!damage.ok){if(damage.code==='protected-role')continue;return fail(damage.code)}
   changes++;
   if(damage.gearWear){
    const r=wear(actor,'gear','wear',damage.gearWear.assetId,damage.gearWear.points,'encounter');
    if(!r.ok)return r;
   }
  }else if(e.type==='vehicle-wear'){
   const w=wear(actor,'vehicle','wear',e.assetId,e.points,e.source);
   if(!w.ok)return w;
  }else return fail('unknown-motion-effect');
 }
 return changes?{ok:true,changed:true}:{ok:false,code:'no-effect'};
}

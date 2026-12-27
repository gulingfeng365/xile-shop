// Read-only child projection for an already authorized owner's own game
// case. This helper never chooses a case or a viewer and is NOT mounted.
// The current client's scene/reference identity contract must be resolved
// before these children are substituted into its existing case response.
import {combatSnapshot} from './police-combat.mjs';

const unitLimit=128;
const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const bounded=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
const knownInjury=new Set(['minor','major','requires-care']);
const knownRole=new Set(['patrol','armed','tactical']);

function unitScene(raw){
 if(!record(raw)||!Number.isFinite(raw.x)||!Number.isFinite(raw.y))return null;
 // This is the established read-only public status projection. Do not
 // return raw vitals, the recovery phase, source identities or receipts.
 const summary=combatSnapshot(raw);
 const shield=bounded(summary.shield,0,140),max=bounded(summary.shieldMax,0,140);
 const view={x:raw.x,y:raw.y,health:bounded(summary.health,0,100),
  shield:shield!==null&&max!==null&&shield<=max?shield:null,shieldMax:max,
  injury:knownInjury.has(summary.injury)?summary.injury:null,down:summary.down===true,
  recoverAt:bounded(summary.recoverAt,0,Number.MAX_SAFE_INTEGER),
  recoverRealMs:bounded(summary.recoverRealMs,0,Number.MAX_SAFE_INTEGER)};
 if(typeof raw.armed==='boolean')view.armed=raw.armed;
 if(typeof raw.cruiser==='boolean')view.cruiser=raw.cruiser;
 if(knownRole.has(raw.role))view.role=raw.role;
 return view;
}
const failure=()=>({ok:false,displayOnly:true,requiresReferenceAdapter:true,children:null});

export function ownerPoliceCaseSceneChildren(currentOwnerCase){
 // Only a bounded, freshly created fragment is returned. The caller keeps
 // the owner's independent case stage, court feedback and legal authority
 // unchanged. The missing unit IDs are intentional: do not substitute
 // invented identifiers or use these children as gameplay targets.
 if(!record(currentOwnerCase))return failure();
 try{
  const children={};
  if(own(currentOwnerCase,'units')){
   const units=currentOwnerCase.units;
   if(!Array.isArray(units)||units.length>unitLimit)return failure();
   const projected=Array.from(units,unitScene);
   if(projected.some(u=>u===null))return failure();
   children.units=projected;
  }
  if(own(currentOwnerCase,'leadOfficer')){
   const lead=currentOwnerCase.leadOfficer;
   if(lead===null)children.leadOfficer=null;
   else{
    const projected=unitScene(lead);
    if(projected===null)return failure();
    children.leadOfficer=projected;
   }
  }
  // Even when empty, flag this as a source-only candidate. No UI injection,
  // alternate identity, new authority, data writes or recovery changes.
  return {ok:true,displayOnly:true,requiresReferenceAdapter:true,children};
 }catch{return failure()}
}

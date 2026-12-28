// Source-only bridge for the existing police view, #1129/#1114/#1137.
// No HTTP mount, key provisioning, action permission, persistence or fallback.
import {_xileG10PoliceProjectionV2 as projection} from './world63-g10-police-reference-display.mjs';
import {createPoliceVisualLabeler,policeVisualLabelAuthority} from './world63-g10-police-visual-labels.mjs';
import {readPrivateVisualCaseIdentity,privateCaseIdentityAuthority} from './world63-g10-private-case-identity.mjs';

export const policeReferenceProjectionAuthority=Symbol('server admitted game-police display references');
export const policeReferenceLookupAuthority=Symbol('server independently admitted existing operation references');
const max=128;
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(x);
const generation=x=>Number.isSafeInteger(x)&&x>0;
const scopeKey=(world,v,event,ref)=>[world,v.uid,v.cid,v.generation,event,ref];
const keyOk=k=>k?.type==='secret'&&k.extractable===false&&k.algorithm?.name==='HMAC'&&
 k.algorithm.hash?.name==='SHA-256'&&Number.isSafeInteger(k.algorithm.length)&&k.algorithm.length>=256&&k.usages?.length===1&&k.usages[0]==='sign';
const bounded=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b?n:null;
const knownRole=new Set(['patrol','armed','tactical']),knownInjury=new Set(['minor','major','requires-care']);
const deny=code=>({ok:false,code,displayOnly:true,publicUnits:[],ownChildren:null,eventLabels:[]});
const scopeOK=(s,viewer)=>plain(s?.people)&&plain(viewer)&&id(viewer.uid)&&id(viewer.cid)&&generation(viewer.generation)&&
 Object.hasOwn(s.people,viewer.uid)&&s.people[viewer.uid]?.cid===viewer.cid&&s.people[viewer.uid]?.generation===viewer.generation;
const validSlot=n=>n===null||Number.isSafeInteger(n)&&n>=0&&n<max;

// Rows are selected by the trusted caller from the existing permitted current
// scene, not browser input. Never infer membership or grant visibility.
function snapshotRows(input,authority){
 if(authority!==policeReferenceProjectionAuthority&&authority!==policeReferenceLookupAuthority)return {code:'authority'};
 const {state,worldKey,viewer,room,rows}=input??{};
 if(!id(worldKey)||!scopeOK(state,viewer)||!projection.room(room)||!Array.isArray(rows)||rows.length>max)return {code:'scope'};
 const v={uid:viewer.uid,cid:viewer.cid,generation:viewer.generation},accepted=[];
 const seen=new Set();
 for(const row of rows){
  if(!plain(row)||!id(row.ownerUid)||!validSlot(row.slot)||!['public','owner'].includes(row.channel)||
   !Object.hasOwn(state.people,row.ownerUid)||row.channel==='owner'&&row.ownerUid!==v.uid)return {code:'row'};
  const p=state.people[row.ownerUid],c=p?.armory?.case;
  if(!plain(c)||!id(p?.cid)||!generation(p.generation)||!projection.room(c.room)||
   row.channel==='public'&&c.room!==room||['custody','criminalHold','sentence'].includes(c.stage))return {code:'case-scope'};
  const raw=row.slot===null?c.leadOfficer:projection.list(c.units)[row.slot];
  const ref=projection.reference(raw,row.ownerUid,row.slot,c.leadId);
  if(!ref)return {code:'reference'};
  const proof=readPrivateVisualCaseIdentity(p,{worldKey,subjectUid:row.ownerUid,cid:p.cid,generation:p.generation},privateCaseIdentityAuthority);
  // Old cases, trimmed proofs and new cases without the original accepted
  // transaction's durable identity remain unknown. No timestamp/slot guesses.
  if(proof.status!=='known')return {code:'event-unproven'};
  const rowKey=JSON.stringify([row.channel,ref]);
  if(seen.has(rowKey))return {code:'duplicate'};
  seen.add(rowKey);
  // Copy only UI inputs, including the already bounded original projection.
  // Keep identity and proof in server-only accepted rows, not response.
  const source=structuredClone(raw);
  accepted.push({ownerUid:row.ownerUid,channel:row.channel,slot:row.slot,ref,event:proof.eventId,
   raw:source,caseInfo:{room:c.room,leadId:c.leadId},stars:Math.max(0,Math.min(5,Number(c.level)||0))});
 }
 // An owner case fragment must be complete, not a partial rewrite that
 // drops a valid existing unit or lead. No fabricated records or labels.
 const ownRows=accepted.filter(r=>r.channel==='owner');
 if(authority===policeReferenceProjectionAuthority&&ownRows.length){
  const c=state.people[v.uid].armory.case;
  const slots=projection.list(c.units);
  if(Array.isArray(c.units)&&slots.length!==c.units.length)return {code:'owner-coverage'};
  for(const [i,raw] of slots.entries())if(projection.reference(raw,v.uid,i,c.leadId)&&!ownRows.some(r=>r.slot===i))return {code:'owner-coverage'};
  if(projection.reference(c.leadOfficer,v.uid,null,c.leadId)&&!ownRows.some(r=>r.slot===null))return {code:'owner-coverage'};
 }
 return {worldKey,viewer:v,room,accepted};
}
function childView(r,label,source){
 const fields=source??{};
 const shield=bounded(fields.shield,0,140),shieldMax=bounded(fields.shieldMax,0,140);
 const out={id:label,x:r.raw.x,y:r.raw.y,health:bounded(fields.health,0,100),
  shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,
  injury:knownInjury.has(fields.injury)?fields.injury:null,down:fields.down===true||r.channel==='owner'&&r.raw.down===true,
  recoverAt:bounded(fields.recoverAt,0,Number.MAX_SAFE_INTEGER),
  recoverRealMs:bounded(fields.recoverRealMs,0,Number.MAX_SAFE_INTEGER)};
 if(r.channel==='public')Object.assign(out,{room:r.caseInfo.room,siren:true,level:r.stars,armed:!!r.raw.armed,
  ...(r.slot===null?{lead:true}:{}),role:knownRole.has(fields.role)?fields.role:'patrol'});
 else{
  for(const k of ['armed','cruiser','hat'])if(typeof r.raw[k]==='boolean')out[k]=r.raw[k];
  if(knownRole.has(r.raw.role))out.role=r.raw.role;
  if(r.raw.kind==='police')out.kind='police';
  if(r.raw.job==='警员')out.job='警员';
  if(r.raw.color==='#365781')out.color='#365781';
 }
 return out;
}
export function createPoliceReferenceProjection({displayKey,summary}={}){
 if(!keyOk(displayKey)||typeof summary!=='function')throw new TypeError('dedicated display key and existing snapshot required');
 const labeler=createPoliceVisualLabeler({displayKey});
 return async function project(input,authority){
  try{
   const s=snapshotRows(input,authority);
   if(authority!==policeReferenceProjectionAuthority||s.code)return deny(s.code??'authority');
   const sources=input.eventReferences??[];
   if(!Array.isArray(sources)||sources.length>64||sources.some(x=>typeof x!=='string'||x.length>260))return deny('event-shape');
   const sourceSnapshot=sources.slice(),unique=new Map(),privateRows=new Map();
   for(const r of s.accepted){
    if(privateRows.has(r.ref)&&privateRows.get(r.ref).event!==r.event)return deny('collision');
    privateRows.set(r.ref,r);
    unique.set(r.ref,{encounterKey:r.event,unitKey:r.ref});
   }
   // Snapshot summaries before signing; user input never enters a reference.
   const material=s.accepted.map(r=>r.channel==='public'?projection.publicUnit(r.raw,r.ownerUid,r.slot,r.caseInfo,r.stars,summary):summary(r.raw));
   if(material.some(m=>!plain(m)))return deny('summary');
   const labels=await labeler({worldKey:s.worldKey,viewer:s.viewer,units:[...unique.values()]},policeVisualLabelAuthority);
   if(!labels.ok||new Set(labels.unitLabels).size!==labels.unitLabels.length)return deny('label');
   const map=new Map([...unique.keys()].map((ref,i)=>[ref,labels.unitLabels[i]]));
   const publicUnits=[],ownChildren={};let owns=false;
   const ownUnits=[];
   for(let i=0;i<s.accepted.length;i++){
    const r=s.accepted[i],label=map.get(r.ref),view=childView(r,label,material[i]);
    if(r.channel==='public')publicUnits.push(view);
    else {owns=true;if(r.slot===null){ownChildren.leadId=label;ownChildren.leadOfficer=view;}else ownUnits.push([r.slot,view])}
   }
   if(ownUnits.length)ownChildren.units=ownUnits.sort((a,b)=>a[0]-b[0]).map(([,value])=>value);
   return {ok:true,displayOnly:true,publicUnits,ownChildren:owns?ownChildren:null,eventLabels:sourceSnapshot.map(ref=>map.get(ref)??null)};
  }catch{return deny('projection')}
 };
}
const enc=new TextEncoder();
async function sign(k,parts){
 const bytes=await crypto.subtle.sign('HMAC',k,enc.encode(JSON.stringify(parts)));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
// Separate lookup channel, distinct from draw labels. This only translates
// an opaque handle after the ORIGINAL handler independently admits the same
// actor, action, current scene and allowed canonical references. It is not a
// capability or permission check and never executes or writes an action.
export async function createPoliceReferenceLookup({displayKey,lookupKey}={}){
 if(!keyOk(displayKey)||!keyOk(lookupKey)||displayKey===lookupKey||
  await sign(displayKey,['world63:key-separation-test'])===await sign(lookupKey,['world63:key-separation-test']))
  throw new TypeError('separate dedicated reference lookup key required');
 const handles=async(input,authority)=>{
  if(authority!==policeReferenceLookupAuthority||!id(input?.operation))return null;
  const s=snapshotRows(input,authority);
  if(s.code)return null;
  const seen=new Map();
  for(const r of s.accepted){
   if(seen.has(r.ref)&&seen.get(r.ref)!==r.event)return null;
   seen.set(r.ref,r.event);
  }
  const operation=input.operation;
  const pairs=await Promise.all([...seen].map(async([ref,event])=>({ref,handle:'w63-ref-'+await sign(lookupKey,
   ['xile-world63:police-reference-lookup:v1',operation,...scopeKey(s.worldKey,s.viewer,event,ref)])})));
  if(new Set(pairs.map(x=>x.handle)).size!==pairs.length)return null;
  return pairs;
 };
 const labeler=createPoliceVisualLabeler({displayKey});
 return Object.freeze({
  // Both opaque namespaces can leave the trusted server. Only an explicitly
  // admitted row has an interaction handle; a drawing label alone never does.
  async issue(input,authority){try{
   if(authority!==policeReferenceLookupAuthority||!id(input?.operation))return {ok:false};
   const snapshot=snapshotRows(input,authority);
   if(snapshot.code)return {ok:false};
   const unique=new Map(snapshot.accepted.map(r=>[r.ref,{encounterKey:r.event,unitKey:r.ref}]));
   const operation=input.operation;
   const pairs=await handles({...input,operation},authority);
   if(!pairs||pairs.length!==unique.size||pairs.some((p,i)=>p.ref!==[...unique.keys()][i]))return {ok:false};
   const labels=await labeler({worldKey:snapshot.worldKey,viewer:snapshot.viewer,units:[...unique.values()]},policeVisualLabelAuthority);
   return labels.ok&&new Set(labels.unitLabels).size===labels.unitLabels.length?
    {ok:true,operation,references:pairs.map((p,i)=>({displayId:labels.unitLabels[i],lookupRef:p.handle}))}:{ok:false};
  }catch{return {ok:false}}},
  async resolve(input,handle,authority){try{
   if(typeof handle!=='string'||!/^w63-ref-[0-9a-f]{64}$/.test(handle))return {ok:false};
   const pairs=await handles(input,authority),found=pairs?.find(p=>p.handle===handle);
   return found?{ok:true,privateOnly:true,canonicalReference:found.ref}:{ok:false}
  }catch{return {ok:false}}}
 });
}

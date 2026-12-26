// Transaction-local, server-created witness for the existing newBusiness ->
// recruit path. This is NOT a census importer, client command, permanent-life
// switch, or authorization to populate older missing slots. No data persists.
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
const attempts=new WeakMap();
const isRecord=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const keys=['funds','energy','trust','skill','loyalty','household','memory','activity'];
function freshRecruit(npc,index){
 return isRecord(npc)&&Object.keys(npc).length===keys.length&&keys.every(k=>Object.hasOwn(npc,k))&&
  npc.funds===0&&npc.energy===75&&npc.trust===50+index%40&&npc.skill===3+index%8&&npc.loyalty===30+index%71&&
  npc.household===Math.floor(index/5)*2+Number(index%5>=2)&&npc.memory==='刚来报到'&&npc.activity==='待命';
}
function firmStart(f){
 return isRecord(f)&&Number.isSafeInteger(f.city)&&f.city>=0&&f.city<63&&
  Number.isSafeInteger(f.sector)&&(f.sector===0||f.sector>=3&&f.sector<12)&&
  typeof f.name==='string'&&f.name.length>0&&(f.owner===null||typeof f.owner==='string'&&f.owner.length>0)&&
  f.privateOwner===true&&f.cash===500&&f.stock===0&&f.open===true&&f.hiring===true&&
  Array.isArray(f.staff)&&f.staff.length===0&&Array.isArray(f.sites)&&f.sites.length===1;
}
function ownIndices(a){return Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i))}
function samePrefix(a,old,present){
 if(!Array.isArray(a)||a.length<old.length)return false;
 for(let i=0;i<old.length;i++)if(Object.hasOwn(a,i)!==present[i]||a[i]!==old[i])return false;
 return true;
}
// Worker calls once immediately after loading the fresh CAS-attempt snapshot
// and before advance or act. The opaque token is never sent to the client.
export function beginWorld63LifeCommit(state){
 if(!isRecord(state)||!Array.isArray(state.npcs)||!Array.isArray(state.firms))return null;
 if(attempts.has(state)){attempts.get(state).poisoned=true;return null}
 const token=Object.freeze({}),npcs=state.npcs.slice(),firms=state.firms.slice();
 const ctx={token,before:world63LifeSnapshot(state),npcs,firms,npcPresent:ownIndices(state.npcs),firmPresent:ownIndices(state.firms),
  firmPlace:firms.map(f=>f?{city:f.city,sector:f.sector}:null),notes:[],seenNpcs:new Set(npcs),seenFirms:new Set(firms),poisoned:false};
 ctx.eligible=npcs.length===firms.length*5&&ctx.npcPresent.every(Boolean)&&ctx.firmPresent.every(Boolean)&&
  npcs.every(isRecord)&&firms.every(isRecord)&&ctx.seenNpcs.size===npcs.length&&ctx.seenFirms.size===firms.length;
 attempts.set(state,ctx);return token;
}
// Sole production call site must be newBusiness, immediately after the actual
// push and recruit and BEFORE simulation mutates those fresh objects. Plain
// advance/recruit, direct population writes, or post-hoc length inference never
// call this. Existing sandbox execution has no witness and is unchanged.
export function noteWorld63EnterpriseGrowth(state,firm,firmIndex,npcStart){
 const c=attempts.get(state);if(!c)return false;
 const reject=()=>{c.poisoned=true;return false};
 if(c.poisoned||!c.eligible||firmIndex!==c.firms.length+c.notes.length||npcStart!==c.npcs.length+c.notes.length*5||
  npcStart!==firmIndex*5||state.firms.length!==firmIndex+1||state.firms[firmIndex]!==firm||
  c.seenFirms.has(firm)||!firmStart(firm)||state.npcs.length!==npcStart+5)return reject();
 const refs=state.npcs.slice(npcStart,npcStart+5);
 if(refs.length!==5||new Set(refs).size!==5||Array.from({length:5},(_,i)=>i).some(i=>!Object.hasOwn(state.npcs,npcStart+i)||
  c.seenNpcs.has(refs[i])||!freshRecruit(refs[i],npcStart+i)))return reject();
 c.seenFirms.add(firm);for(const ref of refs)c.seenNpcs.add(ref);
 c.notes.push({firmIndex,firm,city:firm.city,sector:firm.sector,npcStart,refs,before:world63LifeSnapshot({people:{},npcs:refs})});
 return true;
}
// One-shot final gate immediately before existing writeState/db.batch.
// Regular mutable attributes (income, activity, treatment, knockout, business
// operation) may still evolve. Original life guard remains the authority for
// UID/CID/generation and all terminal-state rules.
export function finishWorld63LifeCommit(token,state){
 const c=attempts.get(state);if(!c||!token||token!==c.token)return false;
 attempts.delete(state);
 if(c.poisoned||!samePrefix(state.npcs,c.npcs,c.npcPresent)||!samePrefix(state.firms,c.firms,c.firmPresent)||
  state.firms.length!==c.firms.length+c.notes.length||state.npcs.length!==c.npcs.length+c.notes.length*5)return false;
 for(let i=0;i<c.firms.length;i++){
  const original=c.firmPlace[i],f=state.firms[i];
  if(original&&(f?.city!==original.city||f?.sector!==original.sector))return false;
 }
 if(!world63LifeUnchanged(c.before,{people:state.people,npcs:state.npcs.slice(0,c.npcs.length)}))return false;
 for(const n of c.notes){
  const f=state.firms[n.firmIndex],refs=state.npcs.slice(n.npcStart,n.npcStart+5);
  if(f!==n.firm||f.city!==n.city||f.sector!==n.sector||refs.length!==5||
   n.refs.some((ref,i)=>refs[i]!==ref||!Object.hasOwn(state.npcs,n.npcStart+i))||
   !world63LifeUnchanged(n.before,{people:{},npcs:refs}))return false;
 }
 return true;
}

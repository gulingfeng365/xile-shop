import {gameProtectiveKit,readProtectiveKit} from './protective-kit.mjs';
import {readWorld63CounterProof} from './world63-protection-counter.mjs';

const slots=['helmet','vest'],byId=new Map(gameProtectiveKit.map(e=>[e.id,e]));
const count=Object.fromEntries(slots.map(k=>[k,gameProtectiveKit.filter(e=>e.slot===k).length]));
const scoped=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const own=(o,k)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.hasOwn(o,k);

// Pass only a current, authenticated server snapshot in context. The request
// may identify a cabinet, never a player, identity, scope, item, or holder.
export function readWorld63ProtectionCounterView(context,selection){
 const {state,version,verifiedUid,worldScope,epochKey,verifiedPresence}=context??{};
 if(state?.format!==2||!int(version,1,Number.MAX_SAFE_INTEGER)||!id(verifiedUid)||!scoped(worldScope)||
    !id(epochKey)||!own(selection,'firm')||Object.keys(selection).length!==1)return null;
 const firm=selection.firm,player=own(state.people,verifiedUid)?state.people[verifiedUid]:null;
 if(!int(firm,0,9999)||!player||!id(player.cid)||!int(player.generation,1,Number.MAX_SAFE_INTEGER)||
    player.suspended||player.incident?.stage==='dead'||player.lifeStatus==='deceased'||player.deceased===true||player.health===0)return null;
 const host=state.firms?.[firm],cabinet=own(state.privateProtectionCounters,firm)?state.privateProtectionCounters[firm]:null;
 if(!host||host.city!==Math.floor(firm/12)||host.sector!==firm%12||
    verifiedPresence?.room!=='district-'+host.city+'-'+host.sector+':1'||
    !Number.isFinite(verifiedPresence.x)||!Number.isFinite(verifiedPresence.y)||
    Math.hypot(verifiedPresence.x-166,verifiedPresence.y-236)>65||
    cabinet?.kind!=='world63-protection-counter-v1'||cabinet.epochKey!==epochKey||cabinet.enabled!==true)return null;
 const clothes=readProtectiveKit(player),custody=player.vitals?.privateProtectionCustody;
 const entries=custody&&typeof custody==='object'&&!Array.isArray(custody)?Object.entries(custody):[];
 const mine=new Map(),ambiguous=new Set();
 if(clothes.status!=='invalid'&&entries.length<=2)for(const [instance,local] of entries){
  if(local?.firm!==firm)continue;
  const issue=readWorld63CounterProof({state,version,epochKey},{
   uid:verifiedUid,cid:player.cid,generation:player.generation,worldScope,version,instance
  });
  if(!issue)continue;
  const kind=byId.get(issue.id);
  if(!kind)continue;
  if(mine.has(kind.slot)){ambiguous.add(kind.slot);continue;}
  const worn=clothes.worn.find(p=>p.instanceId===instance);
  if(worn&&(worn.slot!==kind.slot||worn.grade!==kind.grade||worn.max!==kind.capacity))continue;
  const history=player.vitals?.protectionWear,prior=own(history?.items,instance)?history.items[instance]:null;
  let remaining=Math.min(issue.durability,worn?.value??kind.capacity);
  if(prior){
   if(history.uid!==verifiedUid||history.cid!==player.cid||history.generation!==player.generation||
      history.worldScope!==worldScope||prior.id!==issue.id||!int(prior.issuerRevision,1,issue.issuerRevision)||
      !int(prior.remaining,0,kind.capacity))continue;
   remaining=Math.min(remaining,prior.remaining);
  }
  mine.set(kind.slot,{grade:kind.grade,worn:!!worn,remaining,capacity:kind.capacity});
 }
 return {schema:'world63-protection-counter-view-v1',readOnly:true,groups:slots.map(slot=>({
  slot,gradeCount:count[slot],...(!ambiguous.has(slot)&&mine.has(slot)?{mine:mine.get(slot)}:{})
 }))};
}

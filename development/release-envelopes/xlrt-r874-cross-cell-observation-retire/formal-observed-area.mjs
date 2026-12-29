// One privately reserved source observation per active XL-RT region, shared
// over existing sockets. No player input or formal write and no claim of
// six-source area completeness. Independent extension, never a full renderer.
import {VERSION,MAX_DOWN,label,positive,natural} from './protocol.mjs';
import {validGrant,regionKey,validPoint,sameActor} from './access.mjs';
const maxPeers=24,age=500,cadence=250,maxReserve=750;
const N=Number.isSafeInteger,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const same=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]);
const keys=['world','epoch','owner','alias','life','handle','room','version','x','y','expires','active','allowed','vehicle','canRide'];
const match=(a,b)=>same(a,b,keys);
const peer=p=>p&&Object.keys(p).length===6&&label(p.alias)&&N(p.x)&&N(p.y)&&p.vehicle===false&&natural(p.seq)&&['player','npc'].includes(p.kind);
const inside=(p,a)=>p.kind==='npc'?Math.hypot(p.x-a.x,p.y-a.y)<=1500:Math.abs(p.x-a.x)<=1600&&Math.abs(p.y-a.y)<=1200;
const comparable=(a,b)=>a&&b&&a.alias===b.alias&&a.kind===b.kind&&a.seq===b.seq&&a.x===b.x&&a.y===b.y;
const liveView=p=>p&&p.room==='street'&&p.vehicle===false;
const size=q=>new TextEncoder().encode(JSON.stringify(q)).byteLength;
export function createObservedAreaFanout({region,bounds,current,wall=Date.now,makeToken=()=>crypto.randomUUID()}){
 if(!region||typeof current!=='function')throw Error('private area required');
 let reservation=null,batch=null,lastReserved=-Infinity,lastPublished=-Infinity,views=new WeakMap(),stats={reserved:0,published:0,refused:0,sent:0,cleared:0,bytes:0,fanouts:0,unchangedSkipped:0};
 let lastFingerprint=null,lastPumpAt=null,retryPending=false,retiring=false;const pendingRetired=new Set();
 function active(grant){try{return liveView(grant)&&grant.world==='world63'&&validGrant(grant,bounds,wall())&&regionKey(grant,bounds)===region.key&&current(grant)===true}catch{return false}}
 function liveMember(grant){const m=region.members.get(grant.alias);return m&&!m.closed&&m.ready&&m.number&&!m.frozen&&match(m.actor,grant)&&region.check(m,region.now())}
 function reserved(grant){
  const at=wall();if(reservation?.until<=at)reservation=null;
  if(!active(grant)||reservation||at-lastReserved<cadence){stats.refused++;return null}
  // Require the actual existing ready socket, not an unopened grant.
  if(!liveMember(grant)){stats.refused++;return null}
  const token=makeToken();if(!label(token))return null;const until=Math.min(at+maxReserve,grant.expires);
  if(until<=at)return null;
  reservation={token,grant:{...grant},at,until};lastReserved=at;stats.reserved++;return {token,until}
 }
 function clear(c,reason){
  const old=views.get(c);if(!old)return;views.delete(c);stats.cleared++;
  if(!c.closed&&c.ready&&c.number&&c.generation===old.socketGeneration&&region.check(c,region.now()))region.send(c,{type:'observed-off',generation:c.generation,scope:old.scope,reason})
 }
 // A member closing/transfer/revoke invalidates an in-flight reservation.
 // A prior packet may still contain its old point even though members.get()
 // no longer has it. Never interpret absence of a member as live evidence.
 function retire(actor){
  if(!actor||!label(actor.alias)||actor.room!=='street')return;
  pendingRetired.add(actor.alias);if(retiring)return;retiring=true;
  try{while(pendingRetired.size){
   const alias=pendingRetired.values().next().value;pendingRetired.delete(alias);
   reservation=null;
   const affected=batch&&(batch.self.alias===alias||batch.views.some(p=>p.alias===alias));
   if(affected){batch=null;lastFingerprint=null;lastPumpAt=null;retryPending=false}
   for(const c of region.members.values()){const old=views.get(c);if(affected||old?.views?.has(alias))clear(c,'owner-retired')}
  }}finally{retiring=false}
 }
 if(region.onObservedRetire!=null)throw Error('one original observed retirement owner');
 region.onObservedRetire=retire;
 function sweep(){
  const at=wall();if(reservation?.until<=at)reservation=null;if(batch?.until<=at)batch=null;
  region.expire();if(!batch){for(const c of region.members.values())clear(c,'expired');lastFingerprint=null;lastPumpAt=null}
 }
 function validSnapshot(snapshot,grant,r){
  if(!snapshot||Object.keys(snapshot).length!==8||snapshot.source!=='formal-positive-only'||snapshot.complete!==false||snapshot.displayAuthority!==false||
    !peer(snapshot.self)||snapshot.self.alias!==grant.alias||snapshot.self.kind!=='player'||snapshot.self.seq!==grant.version||snapshot.self.x!==grant.x||snapshot.self.y!==grant.y||!hex(snapshot.scopeDigest)||!N(snapshot.at)||!N(snapshot.until)||
    snapshot.at<r.at||snapshot.at<lastPublished||snapshot.at>wall()||snapshot.until<=wall()||snapshot.until>snapshot.at+age||snapshot.until>grant.expires||
    !Array.isArray(snapshot.views)||snapshot.views.length>maxPeers)return false;
  const seen=new Set([grant.alias]);for(const p of snapshot.views){
   if(!peer(p)||seen.has(p.alias)||!inside(p,grant)||!validPoint({...p,room:'street'},bounds))return false;seen.add(p.alias)
  }return true
 }
 function publish({grant,token,snapshot}={}){
  const r=reservation;if(!r||r.token!==token||!match(grant,r.grant)||!active(grant)||!liveMember(grant)||r.until<=wall()){stats.refused++;return false}
  reservation=null;
  if(!validSnapshot(snapshot,grant,r)){stats.refused++;return false}
  // Copy and freeze the already verified positive subset. Its source
  // lifetime is at most 500ms; no extrapolation or merge with hidden rows.
  batch=Object.freeze({...snapshot,self:Object.freeze({...snapshot.self}),views:Object.freeze(snapshot.views.map(v=>Object.freeze({...v})))});
  lastPublished=batch.at;stats.published++;pump();return true
 }
 function one(c){
  if(!batch||!c.ready||!c.number||c.frozen||!active(c.actor)||!region.check(c,region.now())){clear(c,'inactive');return}
  const at=wall();if(batch.until<=at){clear(c,'expired');return}
  const a=c.actor,old=views.get(c);
  const self={alias:a.alias,kind:'player',x:a.x,y:a.y,vehicle:false,seq:a.version};
  // The source viewer itself has an original formal grant. Treat that
  // explicitly as an observed positive player for other authorized views.
  const visible=new Map();for(const p of [batch.self,...batch.views]){
   if(p.alias===a.alias||!inside(p,a))continue;
   // A current region member can have moved since this batch. Never
   // publish older duplicate coordinates for a currently confirmed peer.
   const member=region.members.get(p.alias);if(member&&(!active(member.actor)||member.actor.version!==p.seq||member.actor.x!==p.x||member.actor.y!==p.y))continue;
   visible.set(p.alias,p)
  }
  const previous=old&&old.socketGeneration===c.generation&&same(old.actor,a,['world','epoch','owner','alias','life','handle','room'])&&old.until>at?old:null;
  if(visible.size>maxPeers){clear(c,'capacity');return}
  const up=[],remove=[];for(const [alias,p] of visible)if(!previous||!comparable(previous.views.get(alias),p))up.push(p);if(previous)for(const alias of previous.views.keys())if(!visible.has(alias))remove.push(alias);
  if(previous&&previous.batchAt===batch.at&&comparable(previous.self,self)&&!up.length&&!remove.length)return;
  const scope=previous?.scope??makeToken();if(!label(scope))return;
  const payload={type:'observed',generation:c.generation,version:VERSION,scope,epoch:a.epoch,full:!previous,base:previous?.number??0,number:(previous?.number??0)+1,at:batch.at,sentAt:at,sentMonotonic:region.now(),until:Math.min(batch.until,a.expires),self,up,remove,source:'formal-positive-only',complete:false,displayAuthority:false};
  if(payload.until<=at||size(payload)>MAX_DOWN)return;
  // Budgeted movement transport. Failure does not advance a sequence; a
  // future accepted source resumes full after the old view expires.
  if(!region.send(c,payload,true)){retryPending=true;return}
  views.set(c,{actor:{...a},socketGeneration:c.generation,scope,number:payload.number,until:payload.until,batchAt:batch.at,views:visible,self});
  stats.sent++;stats.bytes+=size(payload)
 }
 function pump(){
  sweep();if(!batch)return;
  const fingerprint=JSON.stringify([...region.members.values()].map(c=>[c.generation,c.number>0,c.frozen??false,c.actor.handle,c.actor.owner,c.actor.version,c.actor.x,c.actor.y,c.actor.expires,c.actor.room,c.actor.vehicle]));
  if(lastPumpAt===batch.at&&lastFingerprint===fingerprint&&!retryPending){stats.unchangedSkipped++;return}
  lastPumpAt=batch.at;lastFingerprint=fingerprint;retryPending=false;stats.fanouts++;for(const c of region.members.values())one(c)
 }
 return {reserve:reserved,publish,pump,clear,stats,get batchAt(){return batch?.at??null}}
}
// Receiver extension for original Channel.onExtension. It never changes
// Channel.mode, ordinary world membership, gameplay inputs or renderer.
export function createObservedAreaReceiver({allowed,currentGeneration,now=()=>performance.now(),transitBudget=()=>Infinity,onShadow=()=>{},onClear=()=>{}}={}){
 if([allowed,currentGeneration,now,transitBudget,onShadow,onClear].some(f=>typeof f!=='function'))throw Error('private client scope required');
 let scope=null,number=0,at=-1,until=0,self=null,items=new Map(),generation=null,highAt=-1,retired=new Set();
 function clear(reason){if(scope){retired.add(scope);if(retired.size>32)retired.delete(retired.values().next().value)}scope=null;number=0;at=-1;until=0;self=null;items.clear();onClear(reason)}
 function snapshot(){if(!allowed()||!scope||now()>=until){if(scope)clear('expired');return null}return {source:'formal-positive-only',complete:false,displayAuthority:false,number,views:[...items.values()],self}}
 function receive(q){
  if(!['observed','observed-off'].includes(q?.type))return false;
  if(!allowed()||q.generation!==currentGeneration()){clear('scope');return true}
  if(generation!==q.generation){clear('generation');generation=q.generation;highAt=-1;retired.clear()}
  if(q.type==='observed-off'){if(q.scope===scope)clear(q.reason||'expired');return true}
  if(q.source!=='formal-positive-only'||q.complete!==false||q.displayAuthority!==false||q.version!==VERSION||!label(q.scope)||!label(q.epoch)||!N(q.at)||!N(q.sentAt)||!Number.isFinite(q.sentMonotonic)||q.sentMonotonic<0||!N(q.until)||q.sentAt<q.at||q.until<=q.sentAt||q.until-q.at>age||!positive(q.number)||!natural(q.base)||!peer(q.self)||!Array.isArray(q.up)||!Array.isArray(q.remove)||q.up.length>maxPeers||q.remove.length>maxPeers){clear('invalid');return true}
  if(q.full&&(retired.has(q.scope)||q.at<highAt||scope===q.scope&&number>0))return true;
  if(q.full?(q.base!==0||q.number!==1||q.remove.length||q.at<at):(!scope||q.scope!==scope||q.base!==number||q.number!==number+1||q.at<at||q.self.alias!==self.alias||q.self.seq<self.seq)){clear('order');return true}
  const next=q.full?new Map():new Map(items),seen=new Set();for(const a of q.remove){if(!label(a)||seen.has(a)||!next.delete(a)){clear('remove');return true}seen.add(a)}
  for(const p of q.up){const old=next.get(p?.alias);if(!peer(p)||p.alias===q.self.alias||seen.has(p.alias)||old&&(p.seq<old.seq||p.kind!==old.kind||p.seq===old.seq&&(p.x!==old.x||p.y!==old.y))){clear('delta');return true}seen.add(p.alias);next.set(p.alias,p)}
  if(next.size>maxPeers){clear('capacity');return true}
  const budget=q.until-q.sentAt-transitBudget(q);if(!Number.isFinite(budget)||budget<=0){clear('latency');return true}scope=q.scope;number=q.number;at=q.at;highAt=Math.max(highAt,q.at);until=now()+budget;self=q.self;items=next;onShadow(snapshot());return true
 }
 return {receive,snapshot,clear}
}

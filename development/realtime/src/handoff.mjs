import {regionKey,sameActor,validGrant} from './access.mjs';
import {generation,natural,positive} from './protocol.mjs';

// Channel adapter for the owner's existing single-writer fence. This module
// does not mint a position grant, own membership, or maintain an event log.
// read()/cas() must be linearizable. CAS matches actor, session, life,
// world epoch, owner, revision and freeze token in ONE owner transaction.
export function behind(a,b){
 return !a||!natural(a.revision)||!natural(a.event)||!natural(b?.revision)||!natural(b.event)||
  a.revision<b.revision||a.event<b.event;
}
function grantMatches(a,b){
 return sameActor(a,b)&&a.owner===b.owner&&a.version===b.version;
}
function current(region,c){
 return !c.closed&&region.members.get(c.actor.alias)===c;
}
export async function deadline(promise,ms){
 let timer;
 try{return await Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('timeout')),Math.max(1,ms));
 })])}finally{clearTimeout(timer)}
}

export class Handoff{
 constructor({owner,stage,drain,check,resume=null,timeout=1500,wait=deadline,id=generation}){
  if(![owner?.read,owner?.cas,stage,drain,check].every(f=>typeof f==='function')||
    !positive(timeout)||timeout>10000)throw Error('handoff dependencies');
  Object.assign(this,{owner,stage,drain,check,resume,timeout,wait,id});
 }
 async move(region,c,destination){
  const actor=c.actor,now=region.now(),end=now+this.timeout;
  if(!current(region,c)||!c.number||c.frozen||!region.check(c,now)||
   !validGrant(destination,region.bounds,region.wall())||!sameActor(actor,destination)||
   destination.owner!==actor.owner+1||destination.version<=actor.version)return 'denied';
  const target=regionKey(destination,region.bounds);
  if(target===region.key||this.check(actor,destination)!==true)return 'denied';
  const token=this.id(),intent={token,target,from:region.key};
  // Stop new requests before waiting for already accepted work. The original
  // service resolves pending operations using the original action numbers.
  c.frozen=token;
  region.send(c,{type:'freeze',generation:c.generation,version:actor.owner});
  const timed=p=>this.wait(p,end-region.now());
  let before=null,held=null;
  try{
   const mark=await timed(this.drain(c));
   before=await timed(this.owner.read(actor));
   if(!current(region,c)||!before||before.phase!=='active'||!grantMatches(before.actor,actor)||
      before.area!==region.key||behind(mark,before.mark))throw Error('stale');
   const lock={...before,phase:'held',intent,mark};
   held=await timed(this.owner.cas(before,lock));
   if(!held||held.phase!=='held'||held.intent?.token!==token)throw Error('conflict');
   // A staged receiver holds no write capability and cannot publish. Its
   // reservation expires by itself if it never sees a committed new owner.
   const receipt=await timed(this.stage({intent,actor:destination,mark}));
   if(!current(region,c)||region.now()>=end||receipt?.token!==token||receipt.area!==target||
     behind(receipt.mark,mark)||this.check(actor,destination)!==true||
     !validGrant(destination,region.bounds,region.wall()))throw Error('not ready');
   const active={phase:'active',area:target,actor:{...destination},mark:receipt.mark,previous:token};
   const result=await timed(this.owner.cas(held,active));
   if(!result||result.phase!=='active'||result.previous!==token||!grantMatches(result.actor,destination))
    throw Error('commit uncertain');
   return this.finish(region,c,result);
  }catch{
   // A lost reply does not imply failure. Re-read the owner. An outstanding
   // freeze CAS must itself be fenced before the old socket may resume.
   return this.recover(region,c,{token,before,held});
  }
 }
 finish(region,c,record){
  if(!c.closed&&this.resume){
   try{if(this.resume(c,record)===true&&c.closed)return 'transferred'}catch{}
  }
  if(!c.closed){
   region.send(c,{type:'transfer',generation:c.generation,version:record.actor.owner,target:record.area});
   region.close(c);
  }
  return 'transferred';
 }
 async recover(region,c,{token,before,held}){
  const call=p=>this.wait(p,this.timeout);
  try{
   let r=await call(this.owner.read(c.actor));
   if(r?.phase==='active'&&r.previous===token&&r.actor.owner>c.actor.owner&&sameActor(r.actor,c.actor))
    return this.finish(region,c,r);
   if(!r||!grantMatches(r.actor,c.actor)||r.area!==region.key)throw Error('superseded');
   if(r.phase==='held'&&r.intent?.token===token){
    const {intent,...base}=r;
    r=await call(this.owner.cas(r,{...base,phase:'active',aborted:token}));
   }else if(r.phase==='active'&&!held&&before&&r.revision===before.revision){
    r=await call(this.owner.cas(r,{...r,aborted:token}));
   }
   if(!r||r.phase!=='active'||r.area!==region.key||!grantMatches(r.actor,c.actor)||
     !current(region,c)||!region.check(c,region.now()))throw Error('stale');
   c.frozen=false;
   region.send(c,{type:'thaw',generation:c.generation,version:c.actor.owner});
   region.snapshot(c,true);
   return 'rolled-back';
  }catch{
   // Fail closed. Re-login reconciles through the owner, not local guesses.
   region.close(c,'unavailable');return 'recheck';
  }
 }
}

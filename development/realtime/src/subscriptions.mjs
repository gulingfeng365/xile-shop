import {Neighbours,subscriptions} from './interest.mjs';
import {regionKey} from './access.mjs';

// One shared, private read mirror per receiving region, never per player.
// A single source reservation is retained while anyone still needs it.
// bind({key,publish}) must verify the sending owner and return a synchronous
// cancellation handle. The view is separately filtered for each recipient.
export class RegionSubscriptions{
 constructor({key,bounds,bind,now,repair=()=>{},maxMembers=4096}){
  if(!key||![bind,now,repair].every(f=>typeof f==='function'))throw Error('subscription dependencies');
  Object.assign(this,{key,bounds,bind,now,repair});
  this.mirror=new Neighbours(bounds,{maxMembers});
  this.requested=new Map();this.cached=null;this.asOf=-Infinity;
  this.stats={open:0,close:0,updates:0,stale:0,repair:0,highWater:0};
 }
 add(key){
  const known=this.mirror.sources.get(key);
  if(known){known.count++;return}
  if(this.mirror.sources.size>=8)throw Error('neighbour limit');
  const handle={key,number:0,members:new Map(),until:0,count:1};
  this.mirror.sources.set(key,handle);
  this.stats.open++;this.stats.highWater=Math.max(this.stats.highWater,this.mirror.sources.size);
  const publish=frame=>{
   if(this.mirror.sources.get(key)!==handle){this.stats.stale++;return false}
   const now=this.now();
   if(!this.mirror.apply(handle,frame,now)){
    this.stats.stale++;
    if(!handle.until&&!handle.pending){
     handle.pending=true;this.stats.repair++;this.cached=null;
     this.repair(key,handle.number);
    }
    return false;
   }
   handle.pending=false;this.stats.updates++;this.cached=null;return true;
  };
  try{
   handle.cancel=this.bind({key,publish});
   if(typeof handle.cancel!=='function')throw Error('missing subscription handle');
  }catch(e){
   this.remove(key);throw e;
  }
 }
 remove(key){
  const handle=this.mirror.sources.get(key);
  if(!handle||--handle.count>0)return;
  this.mirror.sources.delete(key);this.cached=null;handle.members.clear();
  this.stats.close++;
  try{handle.cancel?.()}catch{this.stats.stale++}
 }
 track(c){
  const p=c.actor,old=this.requested.get(c);
  if(c.closed||regionKey(p,this.bounds)!==this.key){this.forget(c);return false}
  if(old&&old.x===p.x&&old.y===p.y&&old.room===p.room)return true;
  const keys=subscriptions(p,this.bounds,old?.keys);
  keys.delete(this.key);
  const opened=[];
  try{
   for(const key of keys)if(!old?.keys.has(key)){
    this.add(key);opened.push(key);
   }
  }catch{
   for(const key of opened)this.remove(key);
   this.forget(c);return false;
  }
  this.requested.set(c,{keys,x:p.x,y:p.y,room:p.room});
  if(old)for(const key of old.keys)if(!keys.has(key))this.remove(key);
  return true;
 }
 forget(c){
  const info=this.requested.get(c);
  if(!info)return;
  this.requested.delete(c);
  for(const key of info.keys)this.remove(key);
  if(!this.requested.size){this.mirror.clear();this.cached=null}
 }
 peers(c,at){
  if(!this.track(c))throw Error('neighbour subscription unavailable');
  if(!this.cached||at!==this.asOf){
   this.cached=this.mirror.read(at);this.asOf=at;
   for(const source of this.mirror.sources.values()){
    if(source.number&&source.until<=at&&!source.pending){
     source.pending=true;this.stats.repair++;this.repair(source.key,source.number);
    }
   }
  }
  // Adjacent sources overlap in space. Never admit someone from an
  // unwatched cross-section, even when a second receiver needs that cell.
  const scopes=this.requested.get(c).keys;
  if(scopes.size===this.mirror.sources.size)return this.cached??this.mirror.read(at);
  const out=new Map();
  for(const [id,p] of this.cached??this.mirror.read(at))if(scopes.has(regionKey(p,this.bounds)))out.set(id,p);
  return out;
 }
 stop(){
  for(const c of this.requested.keys())this.forget(c);
 }
}

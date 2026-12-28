import {activeAssembly,assemblyBounds,attendance,marchPoint,marchers,nearAssembly} from '../../../site/city2d-associations.js';
import {label,natural,positive} from './protocol.mjs';

// Consume the existing associationView for THIS recipient. The roster,
// owner, volunteer keys and player identities never leave the service.
export function activityView(event,viewer,now,{permitted,version}){
 if(!event||!natural(now)||!positive(event.id)||!positive(version)||!natural(event.count)||
   !natural(event.registered)||permitted(viewer,event)!==true)return null;
 const active=activeAssembly(event,now);
 const phase=now<event.start?'pending':active?'active':'ended';
 const box=active?assemblyBounds(event,now):null;
 const near=active&&viewer.room==='street'&&!viewer.vehicle&&nearAssembly(event,now,viewer.x,viewer.y);
 return {id:event.id,version,at:now,phase,city:event.city,kind:event.kind,box,
  registered:event.registered,serviceCount:event.count,expected:event.turnout??null,
  staged:active?attendance(event,now):0,joined:active&&event.joined===true,
  nearby:!!near,...(near?{slogan:event.slogan,host:event.host}:{})};
}

// Count each confirmed avatar once. These counts describe observation
// coverage, NOT the official registered or projected turnout totals.
export function localCounts(event,now,observations){
 const active=activeAssembly(event,now),seen=new Set();
 let present=0,watching=0,following=0;
 if(active)for(const p of observations){
  if(!p.confirmed||p.room!=='street'||p.vehicle||p.event!==event.id||!label(p.alias)||
   !nearAssembly(event,now,p.x,p.y)||seen.has(p.alias))continue;
  seen.add(p.alias);
  if(p.joined){present++;if(p.following)following++}
  else watching++;
 }
 return {present,following,watching,available:seen.size};
}

// The authoritative owner already chose a participant's route, actions
// and eligibility. Never issue attend/withdraw from movement or proximity.
export function followTarget(event,observation,now){
 if(!event?.joined||!activeAssembly(event,now)||observation.room!=='street'||observation.vehicle||
  observation.follow!==event.id||observation.manual||!nearAssembly(event,now,observation.x,observation.y))return null;
 return marchPoint(event,now,0);
}
export function nearbyMarchers(event,now,cam,permitted){
 if(permitted!==true||!activeAssembly(event,now)||!cam||![cam.left,cam.right,cam.top,cam.bottom].every(Number.isFinite)||
   cam.left>cam.right||cam.top>cam.bottom)return [];
 const out=[];
 for(const p of marchers(event,now,cam)){
  if(p.x<cam.left||p.x>cam.right||p.y<cam.top||p.y>cam.bottom)continue;
  out.push({id:p.id,event:p.assembly,x:p.x,y:p.y,dir:p.dir,step:p.step,gesture:p.gesture,placard:p.placard});
 }
 return out;
}

// A bounded, per-receiver presentation cursor, not a transport or ledger.
// Start from a versioned snapshot. Missing or nonconsecutive revisions
// require a new snapshot, never replay a whole performance for a late join.
export class ActivityCursor{
 constructor({scope,allowed,render,repair}){
  this.scope=scope;this.allowed=allowed;this.render=render;this.repair=repair;this.reset();
 }
 reset(){this.current=null;this.pending=false;this.played=new Map()}
 usable(frame){
  return frame&&frame.scope===this.scope&&positive(frame.id)&&positive(frame.version)&&natural(frame.at)&&
   this.allowed(frame)===true;
 }
 full(frame){
  if(!this.usable(frame))return false;
  if(this.current&&(frame.id!==this.current.id||frame.version<=this.current.version||
    frame.at<this.current.at||this.current.phase==='ended'&&frame.phase!=='ended'))return false;
  if(!['pending','active','ended'].includes(frame.phase))return false;
  this.current=frame;this.pending=false;
  if(frame.phase==='ended')this.played.clear();
  return true;
 }
 apply(frame,now){
  const last=this.current;
  if(!this.usable(frame)||!last||last.id!==frame.id||frame.version<=last.version||
    last.phase==='ended'||frame.at<last.at||!natural(now)||frame.at>now||this.pending)return false;
  if(frame.base!==last.version){
   this.pending=true;this.repair(last.id,last.version);return false;
  }
  if(!['pending','active','ended'].includes(frame.phase)||!Array.isArray(frame.effects)||frame.effects.length>128)return false;
  for(const [id,until] of this.played)if(until<=now)this.played.delete(id);
  const accepted=[];
  for(const event of frame.effects){
   if(!label(event?.id)||!natural(event.at)||!natural(event.until)||event.at>frame.at||event.until<=event.at||
     event.assembly!==last.id||event.scope!==last.scope||!this.allowed(event))return false;
   if(event.until>now&&!this.played.has(event.id)&&!accepted.some(e=>e.id===event.id))accepted.push(event);
  }
  if(this.played.size+accepted.length>512){
   this.pending=true;this.repair(last.id,last.version);return false;
  }
  this.current={...last,...frame,effects:undefined};
  for(const e of accepted){
   this.played.set(e.id,e.until);this.render(e);
  }
  if(frame.phase==='ended')this.played.clear();
  return true;
 }
}

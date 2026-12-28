import {validGrant,validPoint} from './access.mjs';
import {behind} from './handoff.mjs';
import {label,natural,positive} from './protocol.mjs';

// [sample Hz, interval ms, jitter span ms]. NPC and transit owners persist
// their own schedules, bookings and confirmations. Never checkpoint those here.
export const activity=Object.freeze({
 idle:[0,30000,30000],walk:[10,20000,10000],run:[20,5000,5000],
 drive:[25,3000,2000],fast:[40,2000,2000],engaged:[25,1000,1000],dense:[25,500,500],
 npc:[5,0,0],interaction:[12,0,0],distant:[0,0,0],transit:[15,0,0]
});
const identity=p=>[p.world,p.epoch,p.alias,p.life].join('|');
const pose=p=>({room:p.room,x:p.x,y:p.y,vehicle:p.vehicle});
const samePose=(a,b)=>a.room===b.room&&a.vehicle===b.vehicle&&a.x===b.x&&a.y===b.y;
const validMark=m=>natural(m?.event)&&natural(m?.revision);
function hash(text){
 let n=0;
 for(let i=0;i<text.length;i++)n=(Math.imul(n,31)+text.charCodeAt(i))>>>0;
 return Math.imul(n^(n>>>13),2654435761)>>>0;
}
export function interval(key,state){
 if(!Object.hasOwn(activity,state))throw Error('unsupported activity');
 const [,base,spread]=activity[state];
 return base?base+hash(key)%spread:0;
}
export function later(a,b){
 if(!b)return true;
 if(a.id!==b.id||a.owner<b.owner||behind(a.mark,b.mark))return false;
 return a.owner>b.owner||a.version>b.version||a.version===b.version&&a.cursor>b.cursor;
}
function record(p,cursor,mark){
 if(![p.world,p.epoch,p.alias].every(label)||!positive(p.life)||!positive(p.owner)||!positive(p.version)||
  !natural(cursor)||!validMark(mark))throw Error('invalid checkpoint');
 return {id:identity(p),owner:p.owner,version:p.version,cursor,mark:{event:mark.event,revision:mark.revision},...pose(p)};
}

// Host persist(batch) must condition on the exact current writer and
// checkpoint cursor in the same transaction. A call never implies success.
export class Checkpoints{
 constructor({bounds,persist,batch=64,maximum=2048}){
  if(!bounds||typeof persist!=='function'||!positive(batch)||!positive(maximum))throw Error('checkpoint owner');
  Object.assign(this,{bounds,persist,batch,maximum});
  this.rows=new Map();this.saving=false;
  this.stats={saved:0,batches:0,retries:0,superseded:0,skipped:0,highWater:0};
 }
 observe(actor,{cursor,mark,state,now,immediate=false}){
  if(!validPoint(actor,this.bounds)||typeof actor.vehicle!=='boolean'||!Number.isFinite(now))throw Error('invalid point');
  const item=record(actor,cursor,mark),key=item.id,period=interval(key,state);
  if(!period)return false;
  const old=this.rows.get(key);
  if(old&&!later(item,old.item))return false;
  if(!old&&this.rows.size>=this.maximum)throw Error('checkpoint backlog');
  const dirty=immediate||!!old?.immediate||!!old?.saving||!old?.saved||old.saved.owner!==item.owner||old.saved.version!==item.version||
   !samePose(old.saved,item)||old.saved.mark.event!==item.mark.event||old.saved.mark.revision!==item.mark.revision;
  const deadline=old&&old.item.owner===item.owner?Math.min(old.due,now+period):
   now+hash(key+':phase')%period;
  const due=immediate?now:dirty?deadline:now+period;
  this.rows.set(key,{item,state,dirty,due,period,saved:old?.saved,immediate:immediate||!!old?.immediate,saving:!!old?.saving});
  this.stats.highWater=Math.max(this.stats.highWater,this.rows.size);
  if(!dirty)this.stats.skipped++;
  return dirty;
 }
 retire(actor){
  const key=identity(actor),r=this.rows.get(key);
  if(!r||r.item.owner!==actor.owner||r.dirty)return false;
  return this.rows.delete(key);
 }
 async flush(now){
  if(this.saving)return false;
  this.saving=true;
  try{
   const due=[...this.rows.values()].filter(r=>r.dirty&&r.due<=now);
   due.sort((a,b)=>Number(b.immediate)-Number(a.immediate)||a.due-b.due);
   for(let i=0;i<due.length;i+=this.batch){
    const list=due.slice(i,i+this.batch).filter(r=>this.rows.get(r.item.id)===r);
    if(!list.length)continue;
    let results;
    for(const r of list)r.saving=true;
    this.stats.batches++;
    try{results=await this.persist(list.map(r=>r.item))}catch{}
    for(const [j,r] of list.entries()){
     const status=results?.[j],current=this.rows.get(r.item.id);
     if(current)current.saving=false;
     if(status==='saved'){
      this.stats.saved++;
      if(!current||current.item.owner!==r.item.owner)continue;
      current.saved=r.item;
      if(current===r){
       current.dirty=false;current.immediate=false;
       current.due=now+current.period;
      }else if(!current.immediate){
       current.dirty=!samePose(current.item,r.item)||current.item.version!==r.item.version||
        current.item.mark.event!==r.item.mark.event||current.item.mark.revision!==r.item.mark.revision;
       current.due=now+Math.min(current.period,r.period);
      }
     }else if(status==='superseded'){
      this.stats.superseded++;
      if(current===r)this.rows.delete(r.item.id);
     }else{
      this.stats.retries++;
      if(current===r)r.due=now+500;
     }
    }
   }
   return true;
  }finally{this.saving=false}
 }
}

// Restore only presentation motion AFTER the owner has resolved every
// accepted action and attested a continuous tail. A missing hint is safe.
// No balance, health, item, job or travel state is copied from a checkpoint.
export async function resumeProjection({actor,bounds,read,settle,tail,current,wall=Date.now}){
 if(!validGrant(actor,bounds,wall()))return null;
 const key=identity(actor);
 const status=await settle(actor);
 if(!status?.complete||!validMark(status.mark))return null;
 const previous=await read(key);
 const eligible=previous&&previous.id===key&&previous.owner===actor.owner&&previous.version===actor.version&&
  natural(previous.cursor)&&validMark(previous.mark)&&!behind(status.mark,previous.mark)&&
  validPoint(previous,bounds)&&previous.room===actor.room&&previous.vehicle===actor.vehicle;
 const hint=eligible?{...pose(previous),cursor:previous.cursor,mark:previous.mark}:null;
 const out=await tail(actor,hint,status.mark);
 if(!out?.complete||out.id!==key||!validMark(out.mark)||behind(out.mark,status.mark)||
    hint&&out.after!==hint.mark.event||!validGrant(out.actor,bounds,wall())||identity(out.actor)!==key||
    out.actor.handle!==actor.handle||out.actor.owner!==actor.owner||out.actor.version<actor.version||
    !await current(out.actor,out.mark))return null;
 return {actor:out.actor,mark:out.mark,usedHint:!!hint};
}

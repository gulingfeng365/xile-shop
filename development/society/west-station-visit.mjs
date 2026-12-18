import {blockKey,national} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
import {blocker} from '../../site/city2d-geometry.js';

const west=terminals.find(s=>s.name==='喜乐西站'&&s.mode==='高铁');
const door=west&&'metro-'+blockKey(west.i,west.j);
const hall=door&&door+':1';
const enterPoint={scene:hall,x:420,y:470};
const exitPoint={scene:hall,x:420,y:499};
const stepFreshMs=10_000,visitFreshMs=180_000;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const validKey=v=>typeof v==='string'&&v.length>0&&v.length<=160;
const identity=a=>!!a&&validKey(a.world)&&validKey(a.uid)&&validKey(a.cid)&&natural(a.generation);
const same=(a,b)=>identity(a)&&identity(b)&&['world','uid','cid','generation'].every(k=>a[k]===b[k]);
const samePoint=(a,b)=>!!a&&!!b&&a.scene===b.scene&&a.x===b.x&&a.y===b.y;
const foot=p=>p?.scene===hall&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&!blocker(hall,p.x,p.y,null,true);
const assigned=p=>({scene:hall,x:p.x,y:p.y});
const live=(record,t)=>record?.state==='in-hall'&&natural(record.expires)&&t<record.expires;

function contiguous(from,to){
 if(!foot(from)||!foot(to))return false;
 const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
 if(d<=0||d>32)return false;
 const ticks=Math.ceil(d/3);
 for(let i=1;i<=ticks;i++)if(!foot({scene:hall,x:from.x+dx*i/ticks,y:from.y+dy*i/ticks}))return false;
 return true;
}

// Internal only: inject a server-authoritative movement/event reader. Its adapter must
// not use client presence, cached coordinates, or old railway histories as input.
// Returned view is a visual checkpoint, never evidence of boarding or ticket authority.
export function westStationHallVisits({clock,readVerifiedStep}){
 if(typeof clock!=='function'||typeof readVerifiedStep!=='function')throw new TypeError('server clock and verified motion event reader required');
 return Object.freeze({
  async advance(session,current){
   if(!national||!hall||!identity(session))return null;
   const t=clock();
   if(!natural(t))return null;
   const identityNow=Object.freeze({world:session.world,uid:session.uid,cid:session.cid,generation:session.generation});
   const previous=same(identityNow,current)&&current.hall===hall&&current.gate===door?current:null;
   const event=await readVerifiedStep(identityNow);
   if(!same(identityNow,event)||event.gate!==door||event.mode!=='foot'||!natural(event.sequence)||
      !natural(event.at)||!natural(event.at+visitFreshMs)||event.at>t||t-event.at>stepFreshMs||
      previous&&(!natural(previous.sequence)||event.sequence<=previous.sequence||event.at<previous.observed))return null;
   const {world,uid,cid,generation,sequence}=event;
   const base={world,uid,cid,generation,sequence,hall,gate:door,observed:event.at};
   if(event.op==='enter'&&event.from?.scene==='street'&&samePoint(event.to,enterPoint)&&
      foot(event.to)&&!live(previous,t))return {...base,state:'in-hall',position:assigned(event.to),expires:event.at+visitFreshMs};
   if(!live(previous,t)||!samePoint(previous.position,event.from))return null;
   if(event.op==='walk'&&contiguous(event.from,event.to))
    return {...base,state:'in-hall',position:assigned(event.to),expires:event.at+visitFreshMs};
   if(event.op==='exit'&&foot(event.from)&&Math.hypot(event.from.x-exitPoint.x,event.from.y-exitPoint.y)<29&&
      event.to?.scene==='street')return {...base,state:'exited'};
   return null;
  },
  resume(session,current){
   if(!national||!hall||!same(session,current)||current.hall!==hall||current.gate!==door)return null;
   const t=clock();
   if(!natural(t)||!live(current,t)||!natural(current.observed)||current.observed>t||!foot(current.position))return null;
   return {floor:1,...assigned(current.position)};
  }
 });
}

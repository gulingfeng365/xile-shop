import {lakeFooting,parkLakeSurface,blocker} from '../../site/city2d-geometry.js';
import {world63SingleSwimShore} from './world63-single-swim-course-binding.mjs';

// Isolated, private consumer only. An atomic action can arm an observation;
// it does not prove the post-action scene, consent, or issuance.
export const isolatedPostActionCourseShorePolicy=Object.freeze({mode:'isolated-post-action-course-shore-v1'});
const unavailable=Object.freeze({available:false,mayOfferPractice:false,mayIssue:false,maySettle:false});
const id=v=>typeof v==='string'&&/^[A-Za-z0-9:._-]{1,128}$/.test(v);
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const equal=(a,b,keys)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);
const role=['uid','cid','generation','sessionBinding','worldEpoch','epochWorldMs','topologyVersion','version','authorityId','entityId','fence'];
const actionFields=['commitId','actionId','actionSequence'];
const frames=['sceneFrameRevision','controlRevision','blockerRevision'];
const courseFields=['courseId','stageId','issuerId','venueId','lakeId'];
const clocks=['protocol','rate','paused','revision','worldMs','motionMs'];
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const samePoint=(a,b)=>point(a)&&point(b)&&a.x===b.x&&a.y===b.y;
const clock=(t,epoch)=>t?.protocol==='world63-dual-phase-v1'&&t.paused===false&&[50,1.5].includes(t.rate)&&
 int(t.revision)&&int(t.worldMs,epoch)&&int(t.motionMs);
const advancing=(a,b)=>equal(a,b,clocks.slice(0,4))&&a.worldMs<=b.worldMs&&a.motionMs<=b.motionMs;
function freezePacket(p){return Object.freeze({...p,clock:Object.freeze({...p.clock}),settledFoot:Object.freeze({...p.settledFoot})})}
function scoped(p){
 return id(p?.uid)&&id(p.cid)&&int(p.generation,1)&&id(p.sessionBinding)&&id(p.worldEpoch)&&int(p.epochWorldMs)&&
  id(p.topologyVersion)&&int(p.version,1)&&id(p.authorityId)&&id(p.entityId)&&int(p.fence,1)&&int(p.blockerRevision,1)&&
  id(p.commitId)&&id(p.actionId)&&int(p.actionSequence,1)&&int(p.sceneFrameRevision,1)&&int(p.controlRevision,1)&&
  point(p.settledFoot)&&clock(p.clock,p.epochWorldMs)&&int(p.processedWorldMs,p.epochWorldMs)&&p.processedWorldMs<=p.clock.worldMs;
}
function matchesPost(p,a){
 return p?.source==='isolated-world63-post-action-scene-v1'&&p.committed===true&&p.maySettle===false&&
  p.room==='street'&&p.locomotion==='foot'&&scoped(p)&&equal(p,a,role)&&equal(p,a,actionFields)&&
  p.actionSceneFrameRevision===a.sceneFrameRevision&&p.actionControlRevision===a.controlRevision&&
  p.frameRevision===p.sceneFrameRevision&&p.sceneFrameRevision>a.sceneFrameRevision&&
  p.controlRevision>=a.controlRevision&&p.blockerRevision>=a.blockerRevision&&equal(p.actionClock,a.clock,clocks)&&
  p.processedWorldMs>=a.processedWorldMs&&advancing(a.clock,p.clock)&&samePoint(p.settledFoot,a.settledFoot);
}
function matchesCurrent(l,p){
 return l?.active===true&&l.room==='street'&&l.locomotion==='foot'&&equal(l,p,role)&&equal(l,p,actionFields)&&
  equal(l,p,[...frames,'processedWorldMs'])&&equal(l.clock,p.clock,clocks)&&samePoint(l.settledFoot,p.settledFoot);
}
function eastShore(world,p){
 const {x,y}=p.settledFoot,t=world.at(x,y),[u,v,rx,ry]=parkLakeSurface;
 if(t?.key!==world63SingleSwimShore.regionTileKey||t.x!==7843920||t.y!==8347520||!t.lake||
    t.water?.length!==4||!parkLakeSurface.every((n,i)=>n===t.water[i])||lakeFooting(t,x,y)?.kind!=='shore'||
    blocker('street',x,y,world,true,true))return false;
 const dx=x-t.x-u,dy=(y-t.y-v)/ry,rim=rx*Math.sqrt(1-dy*dy);
 return dx>0&&rim-dx>=0&&rim-dx<=24;
}
const permitFields=['approvalRevision','courseRevision','permissionRevision','validFrom','validThrough'];
function allowed(p,s,c){
 if(p?.source!=='isolated-course-opening-permit-v1'||p.status!=='approved'||!equal(p,s,role)||
    !equal(p,s,actionFields)||p.sceneFrameRevision!==s.sceneFrameRevision||!equal(p,c,courseFields)||
    !equal(p.mapScope,world63SingleSwimShore,Object.keys(world63SingleSwimShore))||
    !int(p.approvalRevision,1)||!int(p.courseRevision,1)||!int(p.permissionRevision,1)||
    !int(p.validFrom,s.epochWorldMs)||!int(p.validThrough)||p.validFrom>s.clock.worldMs||p.validThrough<=s.clock.worldMs)return null;
 return Object.freeze(Object.fromEntries(permitFields.map(k=>[k,p[k]])));
}
const off=Object.freeze({arm:async()=>null,read:async()=>unavailable});
export function createIsolatedPostActionCourseShore({policy,enabled=false,owner,officialWorld,course,
 readAtomicActionFrame,readPostActionScene,readCurrentScene,readIsolatedCoursePermit}={}){
 if(policy!==isolatedPostActionCourseShorePolicy||enabled!==true||!owner||typeof owner!=='object'||
    typeof officialWorld?.at!=='function'||!courseFields.every(k=>id(course?.[k]))||
    [readAtomicActionFrame,readPostActionScene,readCurrentScene,readIsolatedCoursePermit].some(f=>typeof f!=='function'))return off;
 const which=Object.freeze(Object.fromEntries(courseFields.map(k=>[k,course[k]])));
 const pending=new WeakMap();let last=null,serial=0;
 return Object.freeze({async arm(caller,commitId){
  if(caller!==owner||!id(commitId))return null;
  const turn=++serial;last=null;
  try{
   const raw=await readAtomicActionFrame(owner,commitId);
   if(turn!==serial||raw?.source!=='isolated-world63-action-frame-durable-v1'||raw.committed!==true||
      raw.commitId!==commitId||raw.room!=='street'||raw.locomotion!=='foot'||!scoped(raw))return null;
   const handle=Object.freeze({});
   pending.set(handle,freezePacket(raw));last=handle;return handle;
  }catch{return null}
 },async read(caller,handle){
  if(caller!==owner||!handle||last!==handle)return unavailable;
  const a=pending.get(handle);
  try{
   const raw=await readPostActionScene(owner,a.commitId);
   if(!matchesPost(raw,a))return unavailable;
   const s=freezePacket(raw);
   if(!matchesCurrent(await readCurrentScene(owner),s)||!eastShore(officialWorld,s))return unavailable;
   const grant=allowed(await readIsolatedCoursePermit(owner,s,which),s,which);
   if(!grant)return unavailable;
   const post=await readPostActionScene(owner,a.commitId);
   if(!matchesPost(post,a)||!equal(post,s,frames)||!equal(post.clock,s.clock,clocks)||
      !matchesCurrent(await readCurrentScene(owner),s))return unavailable;
   const currentGrant=allowed(await readIsolatedCoursePermit(owner,s,which),s,which);
   if(last!==handle||!equal(currentGrant,grant,permitFields)||!matchesCurrent(await readCurrentScene(owner),s)||last!==handle)
    return unavailable;
   return Object.freeze({available:true,source:'isolated-post-action-east-course-shore-v1',
    frameRef:s.commitId,sceneFrameRevision:s.sceneFrameRevision,mayOfferPractice:true,mayIssue:false,maySettle:false});
  }catch{return unavailable}
 }});
}

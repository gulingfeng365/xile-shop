import {blocker,lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';

// Private in-memory server simulation, not a Worker route, official movement, or damage reducer.
export const isolatedLakeProducerPolicy=Object.freeze({mode:'isolated-committed-lake-producer'});
const phase='world63-dual-phase-v1', maxFrameMs=60, stride=.25;
const directions=Object.freeze({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0],hold:[0,0]});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,95}$/.test(s);
const validFoot=p=>p?.room==='street'&&p.mode==='foot'&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const worldKeys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion'];
const clockKeys=['protocol','paused','rate','revision','worldMs','motionMs'];
const selected=(s,keys)=>Object.fromEntries(keys.map(k=>[k,s[k]]));
const equal=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const wireKeys=[...worldKeys,'version','processedWorldMs'];
const headKeys=[...wireKeys,'blockerRevision'];
const rejected=reason=>Object.freeze({ok:false,reason,maySettle:false});
const box=b=>[b?.left,b?.right,b?.top,b?.bottom].every(Number.isFinite)&&b.left<b.right&&b.top<b.bottom;
const covers=(a,b)=>a.left<=b.left&&a.right>=b.right&&a.top<=b.top&&a.bottom>=b.bottom;
const inside=(b,x,y,pad=0)=>x>=b.left-pad&&x<=b.right+pad&&y>=b.top-pad&&y<=b.bottom+pad;
const cover=(x,y,a,b)=>({left:Math.min(x,a)-9,right:Math.max(x,a)+9,top:Math.min(y,b)-9,bottom:Math.max(y,b)+9});

function pinHead(h){
 const c=h?.clock;
 if(!h||['uid','cid','sessionBinding','worldEpoch','topologyVersion'].some(k=>!id(h[k]))||
    !nat(h.generation)||h.generation<1||!nat(h.version)||h.version<1||!nat(h.blockerRevision)||h.blockerRevision<1||
    !nat(h.epochWorldMs)||!nat(h.processedWorldMs)||h.processedWorldMs<h.epochWorldMs||
    c?.protocol!==phase||c.paused!==false||![1.5,50].includes(c.rate)||!nat(c.revision)||
    !nat(c.worldMs)||!nat(c.motionMs)||c.worldMs<h.processedWorldMs)return null;
 return Object.freeze({...selected(h,headKeys),clock:Object.freeze(selected(c,clockKeys))});
}

// readHead/captureBlockers are owner-owned capabilities. The map and immutable
// local collision frame are server inputs; incoming intent never supplies geometry,
// timing, target pose, terrain kind, or an externally assembled path.
export function isolatedLakeMotionProducer({policy,owner,streamId,officialWorld,readHead,captureBlockers,processKey,readDurableEntity,claimDurableEntity}={}){
 if(policy!==isolatedLakeProducerPolicy||!owner||typeof owner!=='object'||!id(streamId)||
  typeof officialWorld?.at!=='function'||typeof readHead!=='function'||typeof captureBlockers!=='function')
  throw Error('isolated owner, game world and trusted producers required');
 let busy=false,cursor=null,latest=null,sequence=0;

 async function seed(caller){
  if(caller!==owner||busy||cursor)return rejected('stream-unavailable');
  busy=true;
  try{
   const raw=await readHead(),head=pinHead(raw),foot=raw?.initialFoot;
   if(!head||!validFoot(foot)||foot.committed!==true||!id(foot.commitId)||
      !equal(foot,head,headKeys)||!equal(foot.clock,head.clock,clockKeys))return rejected('no-authorized-initial-foot');
   const tile=officialWorld.at(foot.x,foot.y);
   if(tile?.lake!==true||!nat(tile.key)||tile.key===0||tile.water?.length!==4||
      parkLakeSurface.some((n,i)=>n!==tile.water[i])||lakeFooting(tile,foot.x,foot.y)||
      blocker('street',foot.x,foot.y,officialWorld,true))return rejected('not-a-verified-dry-bank');
   cursor={head,x:foot.x,y:foot.y,tile};
   return Object.freeze({ok:true,maySettle:false});
  }catch{return rejected('authority-unavailable')}finally{busy=false}
 }

 async function step(caller,intent){
  if(caller!==owner||busy||!cursor)return rejected('stream-unavailable');
  if(!intent||Object.keys(intent).length!==1||!Object.hasOwn(intent,'direction')||
     typeof intent.direction!=='string'||!Object.hasOwn(directions,intent.direction))return rejected('unsupported-movement-intent');
  const direction=directions[intent.direction];
  busy=true;
  try{
   const head=pinHead(await readHead()),old=cursor;
   if(!head||!equal(head,old.head,worldKeys)||head.version<old.head.version||
      head.blockerRevision<old.head.blockerRevision||head.processedWorldMs<old.head.processedWorldMs||
      head.clock.revision!==old.head.clock.revision||head.clock.rate!==old.head.clock.rate||
      head.clock.worldMs<old.head.clock.worldMs)return rejected('motion-stream-changed');
   const delta=head.clock.motionMs-old.head.clock.motionMs;
   if(delta<1||delta>maxFrameMs)return rejected('motion-gap-or-replay');
   const nextX=old.x+direction[0]*delta*stride,nextY=old.y+direction[1]*delta*stride;
   const area=cover(old.x,old.y,nextX,nextY),pinned=await captureBlockers(head,Object.freeze(area),Object.freeze({x:old.x,y:old.y}));
   if(pinned?.owner!==owner||pinned.committed!==true||!equal(pinned,head,headKeys)||
      !equal(pinned.clock,head.clock,clockKeys)||!nat(pinned.blockerRevision)||pinned.blockerRevision===0||
      !box(pinned.coverage)||!covers(pinned.coverage,area)||!Array.isArray(pinned.boxes)||
      pinned.boxes.length>128||!pinned.boxes.every(box))return rejected('missing-current-blocker-coverage');
   const revision=pinned.blockerRevision,rects=pinned.boxes.map(o=>selected(o,['left','right','top','bottom']));
   const current=pinHead(await readHead());
   if(!current||!equal(current,head,headKeys)||!equal(current.clock,head.clock,['protocol','paused','rate','revision'])||
     current.clock.worldMs<head.clock.worldMs||current.clock.motionMs<head.clock.motionMs||
     current.clock.motionMs-head.clock.motionMs>maxFrameMs)return rejected('authority-changed-during-step');
   const passable=(x,y)=>officialWorld.at(x,y)===old.tile&&
    !blocker('street',x,y,officialWorld,true,true)&&!rects.some(b=>inside(b,x,y,7));
   if(!passable(old.x,old.y))return rejected('current-foot-obstructed');
   const reach=Math.hypot(nextX-old.x,nextY-old.y),steps=Math.max(1,Math.ceil(reach/.75));
   let clear=true;
   for(let i=1;i<=steps;i++)if(!passable(old.x+(nextX-old.x)*i/steps,old.y+(nextY-old.y)*i/steps)){clear=false;break}
   const x=clear?nextX:old.x,y=clear?nextY:old.y,from=old.head.clock.motionMs,at=head.clock.motionMs;
   // Bound, do not splice. If a step is blocked, only a known static held foot can be observed.
   const start=Object.freeze([old.x,old.y]),end=Object.freeze([x,y]),motion=x===old.x&&y===old.y?'held':'linear';
   const idKey=streamId+':'+(++sequence);
   const record=Object.freeze({kind:'continuous-footing',room:'street',from,at,
    segments:Object.freeze([Object.freeze({from,to:at,start,end,motion})])});
   latest=Object.freeze({...head,owner,committed:true,source:'isolated-world63-committed-foot-v1',
    commitId:idKey,frameRevision:sequence,blockerRevision:revision,
    ...(nat(pinned.sceneFrameRevision)&&nat(pinned.sceneControlRevision)?{
     sceneFrameRevision:pinned.sceneFrameRevision,sceneControlRevision:pinned.sceneControlRevision}:{}),motion:record});
   cursor={head,x,y,tile:old.tile};
   return Object.freeze({ok:true,commitId:idKey,maySettle:false});
  }catch{return rejected('motion-authority-unavailable')}finally{busy=false}
 }

 // Re-admit the actual still-running server entity into a new session. The
 // data source is the owner's existing in-process cursor, never the journal,
 // browser presence, or an argument describing the desired foot point.
 async function reconnect(caller){
  if(caller!==owner||busy||!cursor||!latest)return rejected('live-water-entity-required');
  busy=true;
  try{
   const old=cursor,head=pinHead(await readHead());
   const sameEntity=worldKeys.filter(k=>k!=='sessionBinding');
   if(!head||!equal(head,old.head,sameEntity)||head.sessionBinding===old.head.sessionBinding||
      head.version<old.head.version||head.processedWorldMs<old.head.processedWorldMs||
      head.blockerRevision<old.head.blockerRevision||head.clock.revision<old.head.clock.revision||
      head.clock.worldMs<old.head.clock.worldMs||head.clock.motionMs<old.head.clock.motionMs)
    return rejected('new-session-for-same-live-entity-required');
   if(officialWorld.at(old.x,old.y)!==old.tile||!lakeFooting(old.tile,old.x,old.y)||
      blocker('street',old.x,old.y,officialWorld,true,true))
    return rejected('live-entity-not-at-verified-water-foot');
   const area=cover(old.x,old.y,old.x,old.y),
    pinned=await captureBlockers(head,Object.freeze(area),Object.freeze({x:old.x,y:old.y}));
   if(pinned?.owner!==owner||pinned.committed!==true||!equal(pinned,head,headKeys)||
      !equal(pinned.clock,head.clock,clockKeys)||!box(pinned.coverage)||!covers(pinned.coverage,area)||
      !Array.isArray(pinned.boxes)||pinned.boxes.length>128||
      !pinned.boxes.every(rect=>box(rect)&&!inside(rect,old.x,old.y,7)))
    return rejected('reconnect-foot-not-covered');
   const current=pinHead(await readHead());
   if(!current||!equal(current,head,headKeys)||!equal(current.clock,head.clock,clockKeys))
    return rejected('reconnect-authority-changed');
   // Set a new time anchor instead of republishing or extending the old span.
   // The normal 60ms limit applies to the first newly observed motion step.
   cursor={head,x:old.x,y:old.y,tile:old.tile};
   latest=null;
   return Object.freeze({ok:true,mode:'current-foot-rebound',maySettle:false});
  }catch{return rejected('motion-authority-unavailable')}finally{busy=false}
 }

 // Cold backend restart only. The storage port is private and must publish
 // server-committed entity state, not an arbitrary historical observation.
 async function restore(caller){
  if(caller!==owner||busy||cursor||latest||!id(processKey)||typeof readDurableEntity!=='function'||
    typeof claimDurableEntity!=='function')return rejected('cold-durable-owner-required');
  busy=true;
  try{
   const raw=await readHead(),head=pinHead(raw);
   if(!head||!id(raw?.entityId)||!id(raw.authorityId))return rejected('current-authority-not-ready');
   const who=Object.freeze({authorityId:raw.authorityId,entityId:raw.entityId,streamId,processKey,head});
   const found=await readDurableEntity(who);
   const sameEntity=[...worldKeys.filter(k=>k!=='sessionBinding'),'version'];
   if(found?.source!=='isolated-world63-durable-entity-v1'||found.committed!==true||found.ownerFenced!==true||
      !id(found.revision)||!nat(found.frameRevision)||found.frameRevision<1||found.frameRevision>=Number.MAX_SAFE_INTEGER||
      !id(found.lastCommitId)||found.lastCommitId!==streamId+':'+found.frameRevision||
      !equal(found,who,['authorityId','entityId','streamId'])||!equal(found,head,sameEntity)||
      !validFoot(found)||!nat(found.clock?.worldMs)||!nat(found.clock?.motionMs)||!nat(found.clock?.revision)||
      found.clock.protocol!==phase||found.clock.worldMs>head.clock.worldMs||found.clock.motionMs>head.clock.motionMs||
      found.clock.revision>head.clock.revision||!nat(found.blockerRevision)||found.blockerRevision>head.blockerRevision||
      !nat(found.processedWorldMs)||found.processedWorldMs>head.processedWorldMs)
    return rejected('durable-entity-not-current');
   const {x,y,frameRevision,revision}=found;
   const tile=officialWorld.at(x,y);
   if(tile?.lake!==true||!nat(tile.key)||tile.key!==found.tileKey||tile.water?.length!==4||
      parkLakeSurface.some((n,i)=>n!==tile.water[i])||!lakeFooting(tile,x,y)||
      blocker('street',x,y,officialWorld,true,true))return rejected('durable-water-foot-not-verified');
   const area=cover(x,y,x,y),pinned=await captureBlockers(head,Object.freeze(area),Object.freeze({x,y}));
   if(pinned?.owner!==owner||pinned.committed!==true||!equal(pinned,head,headKeys)||
      !equal(pinned.clock,head.clock,clockKeys)||!box(pinned.coverage)||!covers(pinned.coverage,area)||
      !Array.isArray(pinned.boxes)||pinned.boxes.length>128||
      !pinned.boxes.every(rect=>box(rect)&&!inside(rect,x,y,7)))return rejected('cold-foot-not-covered');
   const latestRaw=await readHead(),current=pinHead(latestRaw);
   if(!current||!equal(latestRaw,raw,['entityId','authorityId'])||
      !equal(current,head,headKeys)||!equal(current.clock,head.clock,clockKeys))
    return rejected('cold-authority-changed');
   // Storage must compare-and-set only the exact still-current, fenced row
   // and the pinned current head. It cannot successfully claim twice.
   if(await claimDurableEntity(who,revision)!==true)return rejected('durable-owner-claim-refused');
   sequence=frameRevision;
   cursor={head,x,y,tile};
   return Object.freeze({ok:true,mode:'durable-current-foot-rebound',maySettle:false});
  }catch{return rejected('motion-authority-unavailable')}finally{busy=false}
 }

 // Matches the private 8c17 request shape, returns only the exact latest cut.
 // No stale pose is returned merely because an older valid actor asks again.
 function readCommittedFoot(caller,pin){
  return caller===owner&&latest&&pin?.commitId===latest.commitId&&equal(pin,latest,wireKeys)&&
   equal(pin.clock,latest.clock,clockKeys)?latest:null;
 }
 return Object.freeze({seed,step,reconnect,restore,readCommittedFoot});
}

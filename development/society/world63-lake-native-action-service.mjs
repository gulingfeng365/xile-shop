// Isolated native game service for the existing lake's east shallows.
// Readiness is private. No HTTP/UI, production binding, payment or player write.
import {lakeFooting,parkLakeSurface} from '../../site/city2d-geometry.js';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakeDurableD1,isolatedLakeDurablePolicy} from './world63-lake-durable-d1.mjs';
import {isolatedLakeSceneCoverage} from './world63-lake-scene-operations.mjs';
export const isolatedLakeNativeActionPolicy=Object.freeze({mode:'isolated-native-east-bank-action'});
const no=reason=>Object.freeze({ok:false,reason,maySettle:false});
const key=x=>typeof x==='string'&&/^[A-Za-z0-9:._-]{1,96}$/.test(x);
const same=(a,b,list)=>list.every(k=>a?.[k]===b?.[k]);
const identity=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs','blockerRevision'];
const clocks=['protocol','rate','paused','revision','motionMs','worldMs'];
const dirs=['east','west','north','south'];
const inert=Object.freeze({restore:async()=>no('native-action-not-mounted'),
 commit:async()=>no('native-action-not-mounted'),readAtomicActionFrame:async()=>null,
 observePostActionScene:async()=>no('native-action-not-mounted'),readPostActionScene:async()=>null});
export function isolatedLakeNativeActionService({policy,enabled=false,env,owner,db,slot,streamId,processKey,lakeTileKey,
 officialWorld,readHead,localScene,readNativeAdmission}={}){
 if(policy!==isolatedLakeNativeActionPolicy||enabled!==true||env?.SOCIETY!=='sandbox'||
   env.WORLD63_DUAL_PHASE!=='isolated-v1'||env.WORLD63_LAKE_DURABLE!=='isolated-v1'||
   env.WORLD63_LAKE_NATIVE_ACTION!=='isolated-v1'||!owner||typeof owner!=='object'||!key(processKey)||
   !Number.isSafeInteger(lakeTileKey)||lakeTileKey<=0||typeof officialWorld?.at!=='function'||
   typeof readHead!=='function'||typeof localScene?.read!=='function'||typeof readNativeAdmission!=='function')return inert;
 function selected(x,y){
  const tile=officialWorld.at(x,y),[u,v,rx,ry]=parkLakeSurface;
  if(tile?.key!==lakeTileKey||!tile.lake||tile.water?.length!==4||!parkLakeSurface.every((n,i)=>n===tile.water[i])||
     lakeFooting(tile,x,y)?.kind!=='shore')return null;
  const relX=x-tile.x-u,relY=(y-tile.y-v)/ry,east=rx*Math.sqrt(1-relY*relY);
  return relX>0&&east-relX>=0&&east-relX<=24?tile.key:null;
 }
 const cover=isolatedLakeSceneCoverage({owner,readHead,localScene});
 let engine,ready=false,busy=false,admitted=null;
 const readProof=async(caller,ticket)=>{
  if(caller!==owner||!admitted||admitted.ticket!==ticket)return null;
  const newProof=await readNativeAdmission(owner,ticket),old=admitted.proof;
  return newProof?.issuer===owner&&same(newProof,old,[...identity,'authorityId','entityId','streamId','processKey',
    'kind','actionId','actionSequence','direction','fence','sceneFrameRevision','sceneControlRevision'])&&
    same(newProof.clock,old.clock,clocks)?newProof:null;
 };
 const port=isolatedLakeDurableD1({policy:isolatedLakeDurablePolicy,env,db,owner,slot,
  readCommittedFoot:(caller,p)=>engine.readCommittedFoot(caller,p),readWetTile:selected,readNativeAdmission:readProof});
 async function withScene(p){
  const h=await readHead();
  if(!same(h,p.head,identity)||!same(h.clock,p.head.clock,clocks)||
    h.authorityId!==p.authorityId||h.entityId!==p.entityId||
    !Number.isSafeInteger(h.frameRevision)||!Number.isSafeInteger(h.controlRevision))return null;
  return {...p,head:{...p.head,frameRevision:h.frameRevision,controlRevision:h.controlRevision}};
 }
 engine=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,processKey,streamId,officialWorld,readHead,
  readDurableEntity:async p=>port.loadCommittedEntity(owner,await withScene(p)),
  claimDurableEntity:async(p,r)=>port.claimCommittedEntity(owner,await withScene(p),r),
  captureBlockers:(p,extent,foot)=>selected(foot.x,foot.y)?cover(p,extent,foot):null});
 const who=h=>({authorityId:h?.authorityId,entityId:h?.entityId,head:h,processKey,streamId});
 async function restore(caller){
  if(caller!==owner||busy||ready)return no('private-owner-unavailable');
  busy=true;
  try{const result=await engine.restore(owner);ready=result.ok===true;return result;}
  finally{busy=false}
 }
 async function commit(caller,ticket){
  if(caller!==owner||!ready||busy||!ticket||typeof ticket!=='object')return no('private-owner-unavailable');
  busy=true;
  try{
   const p=who(await readHead()),fence=await port.activeFence(owner,p),
    issued=await readNativeAdmission(owner,ticket);
   if(!fence||issued?.issuer!==owner||issued.kind!=='isolated-live-native-action-v1'||!dirs.includes(issued.direction)||
      !key(issued.actionId)||!Number.isSafeInteger(issued.actionSequence)||issued.actionSequence<1||
      !same(issued,p.head,identity)||!same(issued.clock,p.head.clock,clocks)||issued.fence!==fence.fence||
      !same(issued,p,['authorityId','entityId','processKey','streamId'])||
      issued.sceneFrameRevision!==p.head.frameRevision||issued.sceneControlRevision!==p.head.controlRevision)
    return no('native-action-not-admitted');
   admitted={ticket,proof:Object.freeze({...issued,clock:Object.freeze({...issued.clock})})};
   const frame=await engine.step(owner,{direction:issued.direction});
   if(!frame.ok)return frame;
   // Unpersisted movement is quarantined exactly as in the old durable bridge.
   ready=false;
   const saved=await port.commitEntityFrame(owner,p,fence.fence,fence.revision,frame.commitId,ticket);
   if(!saved)return no('native-action-frame-pending');
   ready=true;
   return Object.freeze({ok:true,commitId:frame.commitId,maySettle:false});
  }catch{return no('native-owner-unavailable')}finally{admitted=null;busy=false}
 }
 async function readAtomicActionFrame(caller,commitId){
  if(caller!==owner||!ready||busy||!key(commitId))return null;
  try{
   const p=who(await readHead()),fence=await port.activeFence(owner,p);
   if(!fence||fence.revision!==commitId)return null;
   return await port.readAtomicActionFrame(owner,p,fence.fence,commitId);
  }catch{return null}
 }
 async function observePostActionScene(caller,commitId){
  if(caller!==owner||!ready||busy||!key(commitId))return no('post-scene-unavailable');
  busy=true;
  try{
   const p=who(await readHead()),fence=await port.activeFence(owner,p);
   if(!fence||fence.revision!==commitId)return no('post-scene-action-not-current');
   const old=await port.readActionForPostScene(owner,p,fence.fence,commitId);
   if(!old||!selected(old.x,old.y))return no('post-scene-not-new');
   const area={left:old.x-12,right:old.x+12,top:old.y-12,bottom:old.y+12};
   const scene=await cover(p.head,area,{x:old.x,y:old.y});
   if(!scene||!scene.boxes.every(b=>old.x<b.left-7||old.x>b.right+7||old.y<b.top-7||old.y>b.bottom+7))
    return no('post-scene-foot-not-covered');
   const proof={...p.head,issuer:owner,source:'isolated-scene-post-action-v1',commitId,
    x:old.x,y:old.y,actionId:old.actionId,actionSequence:old.actionSequence};
   if(!await port.commitPostActionScene(owner,p,fence.fence,commitId,proof))return no('post-scene-authority-changed');
   return Object.freeze({ok:true,commitId,maySettle:false});
  }catch{return no('post-scene-unavailable')}finally{busy=false}
 }
 async function readPostActionScene(caller,commitId){
  if(caller!==owner||!ready||busy||!key(commitId))return null;
  try{
   const p=who(await readHead()),fence=await port.activeFence(owner,p);
   if(!fence||fence.revision!==commitId)return null;
   return await port.readPostActionScene(owner,p,fence.fence,commitId);
  }catch{return null}
 }
 return Object.freeze({restore,commit,readAtomicActionFrame,observePostActionScene,readPostActionScene});
}

// Private isolated composition: live game movement → fenced durable endpoint.
// This never exposes a frame before the exact endpoint CAS is committed.
import {blocker,parkLakeSurface} from '../../site/city2d-geometry.js';
import {isolatedLakeMotionProducer,isolatedLakeProducerPolicy} from './world63-lake-committed-path-producer.mjs';
import {isolatedLakeDurableD1,isolatedLakeDurablePolicy} from './world63-lake-durable-d1.mjs';
export const isolatedLakeDurableBridgePolicy=Object.freeze({mode:'isolated-lake-durable-bridge-v1'});
const denied=reason=>Object.freeze({ok:false,reason,maySettle:false});
export function isolatedLakeDurableBridge({policy,env,owner,slot,db,processKey,streamId,
 officialWorld,readHead,captureBlockers}={}){
 if(policy!==isolatedLakeDurableBridgePolicy||typeof officialWorld?.at!=='function')throw Error('private bridge required');
 let engine,ready=false,working=false,published=null,restoreConstraint=null;
 const checkedHead=async()=>{const h=await readHead();return !restoreConstraint||Object.keys(restoreConstraint).every(k=>h?.[k]===restoreConstraint[k])?h:null;};
 const port=isolatedLakeDurableD1({policy:isolatedLakeDurablePolicy,env,owner,slot,db,
  readCommittedFoot:(caller,pin)=>engine.readCommittedFoot(caller,pin),
  // The same surveyed tile also contains legitimate dry bank endpoints. Save
  // those endpoints too, or a prior wet row can survive the actual return.
  readWetTile:(x,y)=>{
   const tile=officialWorld.at(x,y);
   return tile?.lake===true&&tile.water?.length===4&&parkLakeSurface.every((n,i)=>tile.water[i]===n)&&
    !blocker('street',x,y,officialWorld,true,true)?tile.key:null;
  }});
 engine=isolatedLakeMotionProducer({policy:isolatedLakeProducerPolicy,owner,processKey,streamId,officialWorld,readHead:checkedHead,captureBlockers,
  readDurableEntity:who=>port.loadCommittedEntity(owner,who),
  claimDurableEntity:(who,rev)=>port.claimCommittedEntity(owner,who,rev)});
 async function restore(caller,expectedLife){
  if(caller!==owner||working||ready)return denied('private-restore-unavailable');
  working=true;
  try{
   restoreConstraint=expectedLife??null;
   const result=await engine.restore(owner);
   if(result.ok)ready=true;
   return result;
  }finally{restoreConstraint=null;working=false}
 }
 async function step(caller,intent){
  if(caller!==owner||working||!ready)return denied('durable-motion-unavailable');
  working=true;
  try{
   const head=await readHead();
   const who={authorityId:head?.authorityId,entityId:head?.entityId,head,processKey,streamId};
   const fence=await port.activeFence(owner,who);
   if(!fence){published=null;ready=false;return denied('durable-owner-not-current');}
   const result=await engine.step(owner,intent);
   if(!result.ok)return result;
   // Once the private cursor has advanced it must not publish, advance again,
   // or advertise recovery unless the same sample wins the durable CAS.
   ready=false;published=null;
   if(!await port.commitEntityFrame(owner,who,fence.fence,fence.revision,result.commitId))
    return denied('durable-motion-pending');
   ready=true;published=result.commitId;
   return result;
  }catch{return denied('durable-motion-unavailable')}finally{working=false}
 }
 function readCommittedFoot(caller,pin){
  return caller===owner&&ready&&pin?.commitId===published?engine.readCommittedFoot(owner,pin):null;
 }
 return Object.freeze({restore,step,readCommittedFoot});
}

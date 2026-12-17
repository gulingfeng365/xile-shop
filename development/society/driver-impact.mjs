// Isolated fixed-obstacle transition for the server-owned local drive lane.
// Presence remains visual only. No HTTP route or automatic pose bootstrap.
import {createMotionCommit,motionFrameId} from './motion-commit.mjs';
import {applyMotionEffects} from './motion-effects.mjs';
const cardinals=Object.freeze([[1,0],[0,1],[-1,0],[0,-1]]);
const valid=n=>Number.isSafeInteger(n)&&n>=0;

// Evidence comes from a private runtime source and contains only the intent to
// continue along the stored heading. Dynamics below own the attempted movement.
export function createDriverImpact({readIntent,terrainAt}){
 if(typeof readIntent!=='function'||typeof terrainAt!=='function')throw new TypeError('private drive lane dependencies required');
 return createMotionCommit({
  async resolveFrame(id,state,clock){
   const intent=await readIntent(id);
   if(!intent||Object.keys(intent).length!==6||intent.id!==id||!motionFrameId(intent.actor)||
      !['coast','accelerate'].includes(intent.input)||intent.revision!==clock.revision||
      intent.worldVersion!==clock.version||!valid(intent.seq))return null;
   const actor=Object.hasOwn(state.people??{},intent.actor)?state.people[intent.actor]:null;
   const pose=actor?.serverDrive,vehicleKey=actor?.caravan?.wearKey;
   if(!pose||!motionFrameId(actor.cid)||!motionFrameId(vehicleKey)||pose.cid!==actor.cid||pose.vehicleKey!==vehicleKey||
      pose.revision!==clock.revision||pose.seq+1!==intent.seq||!valid(pose.seq)||
      !valid(pose.worldMs)||pose.worldMs>=clock.worldMs||clock.worldMs-pose.worldMs>10000||
      !Number.isSafeInteger(pose.x)||!Number.isSafeInteger(pose.y)||!motionFrameId(pose.zone)||
      !valid(pose.heading)||!cardinals[pose.heading]||!valid(pose.speed)||pose.speed>48)return null;
   if(await terrainAt(pose.zone,pose.x,pose.y)!=='clear')return null;
   const [dx,dy]=cardinals[pose.heading];
   const attempted=Math.min(48,pose.speed+(intent.input==='accelerate'?4:0));
   for(let offset=1;offset<=attempted;offset++){
    const x=pose.x+dx*offset,y=pose.y+dy*offset;
    const occupancy=await terrainAt(pose.zone,x,y);
    if(occupancy==='clear')continue;
    if(occupancy!=='solid')return null; // unknown map, lake, or another lane: no write
    const subject={target:{type:'player',id:intent.actor},actorCid:actor.cid};
    const impact=attempted>=32;
    return {eventId:id,baseVersion:clock.version,revision:clock.revision,worldMs:clock.worldMs,subject,
     pose:{...pose,x:x-dx,y:y-dy,speed:0,seq:intent.seq,worldMs:clock.worldMs},
     effects:[{...subject,type:'injury',kind:impact?'vehicle-impact':'vehicle-jolt',source:'motion'},
      {...subject,type:'vehicle-wear',assetId:vehicleKey,source:'motion',points:impact?12:4}]};
   }
   return null; // open road belongs to the future continuous movement engine
  },
  applyFrame(next,frame){
   const result=applyMotionEffects(next,frame);
   if(result.ok)next.people[frame.subject.target.id].serverDrive=frame.pose;
   return result;
  }
 });
}

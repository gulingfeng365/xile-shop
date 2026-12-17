import {lakeFooting} from '../../site/city2d-geometry.js';

// Consumes server-integrated pose snapshots only. This is not a player
// request format, a timer based on tab age, or a medical risk model.
const gameSecond=1000;
const exposureCycle=120*gameSecond;
const frameCovers=75*gameSecond;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{2,95}$/.test(x);
const valid=n=>Number.isSafeInteger(n)&&n>=0;

export function progressLakeExposure(previous,pose,clock,world){
 if(clock?.paused!==false||!valid(clock.worldMs)||!valid(clock.revision))
  return {ok:false,code:'running-clock-required',state:previous,effects:[]};
 if(!pose||!id(pose.cid)||pose.room!=='street'||!valid(pose.x)||!valid(pose.y)||
    !valid(pose.worldMs)||pose.worldMs>clock.worldMs||pose.revision!==clock.revision||
    !['foot','boat','vehicle','bridge'].includes(pose.mode)||typeof pose.swimmingTrained!=='boolean')
  return {ok:false,code:'invalid-server-pose',state:previous,effects:[]};
 if(previous&&(previous.cid!==pose.cid||previous.revision!==clock.revision||pose.worldMs<=previous.worldMs))
  return {ok:false,code:'stale-or-other-life',state:previous,effects:[]};
 const wet=pose.mode==='foot'?lakeFooting(world.at(pose.x,pose.y),pose.x,pose.y):null;
 const deep=wet?.kind==='deep'&&!pose.swimmingTrained;
 // Stale samples never fill a gap or produce derived injuries. Restart
 // the deep-water count on an untracked transition or a safe shore pose.
 const dt=previous?pose.worldMs-previous.worldMs:0;
 let exposure=deep&&previous?.lake===wet.lake&&dt<=frameCovers?previous.exposure+dt:0;
 const count=previous?.count??0;
 const changes=deep&&exposure>=exposureCycle;
 if(changes)exposure-=exposureCycle;
 const state={cid:pose.cid,revision:clock.revision,worldMs:pose.worldMs,
  lake:deep?wet.lake:null,exposure,count:count+Number(changes)};
 const effects=changes?[{actorCid:pose.cid,kind:'water-exposure',source:'environment',worldMs:pose.worldMs,
  eventId:'lake:'+clock.revision+':'+wet.lake+':'+pose.cid+':'+state.count}]:[];
 return {ok:true,state,effects};
}

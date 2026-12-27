// Patch the narrow resume scheduler. No server or movement path changes.
export function patchResume(source){
 const anchor='function remoteBusApproach(trip){';
 const old='trip.approachSearch={x,y,u:p.x,v:p.y,rev,search};\n }\n const {done,value}=trip.approachSearch.search.next();\n if(!done)return \'validating\';\n delete trip.approachSearch;\n if(!value)return null;';
 const guard='if(!job||job.x!==x||job.y!==y||job.rev!==rev||job.u!==p.x||job.v!==p.y){';
 const guardNew='if(!job||job.scene!==world||job.leg!==leg||job.scope!==trip.scope||job.x!==x||job.y!==y||job.rev!==rev||job.u!==p.x||job.v!==p.y){';
 const replacement='trip.approachSearch={scene:world,leg,scope:trip.scope,x,y,u:p.x,v:p.y,rev,search};\n }\n const current=trip.approachSearch;\n scheduleRemoteApproach(trip,current);\n if(!current.complete)return \'validating\';\n delete trip.approachSearch;\n const value=current.value;\n if(!value)return null;';
 const scheduler=`// Long restored walks can need hundreds of 5ms pathfinder slices. Avoid
// tying the whole search to dense-map paint frames. Only the normal frame
// can consume a proof/start walking; never board, move or mark arrival here.
function scheduleRemoteApproach(trip,job){
 if(job.complete||job.scheduled)return;
 const active=()=>autoTrip===trip&&trip.approachSearch===job&&
  trip.state==='verify-approach'&&trip.leg===job.leg&&world===job.scene&&
  (world.busGroundRevision?.()??0)===job.rev&&x===job.x&&y===job.y&&
  !document.hidden&&!walkingSheetOpen()&&!footRoutePaused()&&canPlanAtFeet()&&
  !!trip.scope&&job.scope===trip.scope&&society?.visualReturnScope()===trip.scope&&
  !society.sessionRejected()&&society.live()&&society.roadClockPaused()===false;
 if(!active())return;
 job.scheduled=true;
 const work=()=>{
  job.scheduled=false;
  if(!active())return;
  const {done,value}=job.search.next();
  if(done){job.complete=true;job.value=value;return}
  scheduleRemoteApproach(trip,job);
 };
 setTimeout(work,12);
}
`;
 if(source.split(anchor).length!==2||source.split(old).length!==2||source.split(guard).length!==2)throw Error('resume source drift');
 return source.replace(anchor,()=>scheduler+anchor).replace(old,()=>replacement).replace(guard,()=>guardNew)
}

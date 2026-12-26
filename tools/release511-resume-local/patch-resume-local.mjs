export function patchResume(source){
 const begin='// Long restored walks can need hundreds of 5ms pathfinder slices.';
 const end='// Rendering an entire dense block may take much longer than the route';
 const a=source.indexOf(begin),b=source.indexOf(end,a);if(a<0||b<a||source.indexOf(begin,a+1)!==-1)throw Error('R511 approach anchor');
 const old=source.slice(a,b);
 if(!old.includes('(world.busGroundRevision?.()??0)===job.rev')||!old.includes('job.rev!==rev')||!old.includes('scheduleRemoteApproach(trip,current)'))throw Error('R511 scheduler drift');
 const next=`// Restored approach searches are local. The nationwide revision advances
// when unrelated shops, roads or sites change; it must not starve a footpath.
function remoteApproachNote(trip,stage,job,reason=''){
 canvas.dataset.busApproachStage=stage;
 canvas.dataset.busApproachSlices=String(trip.approachSlices??0);
 canvas.dataset.busApproachRestarts=String(trip.approachRestarts??0);
 canvas.dataset.busApproachGround=String(job?.rev??'-')+'/'+String(world.busGroundRevision?.()??0);
 canvas.dataset.busApproachReason=reason;
}
function remoteApproachActive(trip,job){
 return autoTrip===trip&&trip.approachSearch===job&&trip.state==='verify-approach'&&
  trip.leg===job.leg&&world===job.scene&&x===job.x&&y===job.y&&
  !document.hidden&&!walkingSheetOpen()&&!footRoutePaused()&&canPlanAtFeet()&&
  !!trip.scope&&job.scope===trip.scope&&society?.visualReturnScope()===trip.scope&&
  !society.sessionRejected()&&society.live()&&society.roadClockPaused()===false;
}
const remoteFootprintCurrent=footprint=>!!footprint&&[...footprint.values()].every(v=>world.at(v.x,v.y)===v.tile);
// The search can read a changing world; do not consume its path until the
// actual final segments are swept against current terrain. Remember only
// the tiles touched along that path, not the entire national revision.
function* verifyRemoteProof(job,proof){
 const footprint=new Map();
 let u=job.x,v=job.y,last=performance.now();
 if(!proof?.points?.length||!Number.isFinite(proof.distance))return null;
 const observe=(a,b)=>{
  const tile=job.scene.at(a,b);
  if(!tile||!walkable(a,b,0))return false;
  const key=tile.x+'/'+tile.y,prior=footprint.get(key);
  if(prior&&prior.tile!==tile)return false;
  if(!prior)footprint.set(key,{x:a,y:b,tile});
  return true
 };
 if(!observe(u,v))return null;
 for(const point of proof.points){
  if(!Array.isArray(point)||!point.every(Number.isFinite))return null;
  const [a,b]=point,n=Math.max(1,Math.ceil(Math.hypot(a-u,b-v)/3));
  for(let i=1;i<=n;i++){
   if(!observe(u+(a-u)*i/n,v+(b-v)*i/n))return null;
   if(performance.now()-last>=5){yield;last=performance.now()}
  }
  u=a;v=b;
 }
 if(u!==job.u||v!==job.v||!remoteFootprintCurrent(footprint))return null;
 return {proof,footprint}
}
function advanceRemoteApproach(trip,job){
 if(!remoteApproachActive(trip,job)||job.complete)return;
 trip.approachSlices=(trip.approachSlices??0)+1;
 const {done,value}=job.search.next();
 if(!done){remoteApproachNote(trip,job.phase,job);return}
 if(job.phase==='search'&&value){
  job.phase='verify';job.proof=value;job.search=verifyRemoteProof(job,value);
  remoteApproachNote(trip,'verify',job);return
 }
 job.complete=true;job.value=job.phase==='verify'?value?.proof:null;
 job.footprint=job.phase==='verify'?value?.footprint:null;
 job.reason=job.value?'':job.phase==='verify'?'local-terrain-changed':'no-path';
 remoteApproachNote(trip,job.value?'ready':'failed',job,job.reason);
}
// Only the normal frame consumes a path or moves the character. Timer
// slices run between paints. If a timer is throttled, a later frame can
// recover one slice and invalidate the stale timer token.
function scheduleRemoteApproach(trip,job){
 if(job.complete||job.timer||!remoteApproachActive(trip,job))return;
 const token={};job.timer=token;job.scheduledAt=performance.now();
 setTimeout(()=>{
  if(job.timer!==token)return;
  job.timer=null;
  if(!remoteApproachActive(trip,job))return;
  advanceRemoteApproach(trip,job);scheduleRemoteApproach(trip,job)
 },12);
}
function remoteBusApproach(trip){
 const leg=trip.leg,verified=matchingBusLine(leg);
 const service=verified?{from:leg.from,to:leg.to,line:verified}:
  campusFederalValidation.approachService(world,leg)??regionalBus.approachService(world,leg);
 if(!service||service==='validating'){
  remoteApproachNote(trip,'service',trip.approachSearch,service==='validating'?'validating':'missing');return service
 }
 const p=transitPlatformPoint(transportStops.get(leg.from),'公交');
 if(!p||Math.hypot(x-p.x,y-p.y)<=1700&&verified)return null;
 const rev=world.busGroundRevision?.()??0;
 const job=trip.approachSearch;
 if(!job||job.scene!==world||job.leg!==leg||job.scope!==trip.scope||job.x!==x||job.y!==y||job.u!==p.x||job.v!==p.y){
  if(job)trip.approachRestarts=(trip.approachRestarts??0)+1;
  const search=surveyBoardingWalk({x,y},p,{width:world.w,passable:(u,v)=>walkable(u,v,0),
   roadway:(u,v)=>{const place=pedestrianRoadPlace(world.at(u,v),u,v);return place==='road'?1:place==='zebra'?.18:0},
   walkCost:(u,v)=>pedestrianWalkingPenalty(world.at(u,v),u,v)});
  trip.approachSearch={scene:world,leg,scope:trip.scope,x,y,u:p.x,v:p.y,rev,search,phase:'search'};
 }
 const current=trip.approachSearch;
 if(current.complete&&current.value&&!remoteFootprintCurrent(current.footprint)){
  // Local tile changed after verification but before frame consumption.
  // Keep the original proof only as a proposal, never as a valid path.
  if((current.rechecks??0)>=3){current.value=null;current.reason='local-churn'}
  else{
   current.rechecks=(current.rechecks??0)+1;current.complete=false;current.value=null;
   current.phase='verify';current.search=verifyRemoteProof(current,current.proof);
   remoteApproachNote(trip,'verify',current,'local-recheck')
  }
 }
 if(current.timer&&performance.now()-current.scheduledAt>100){current.timer=null;advanceRemoteApproach(trip,current)}
 scheduleRemoteApproach(trip,current);
 if(!current.complete){remoteApproachNote(trip,current.phase,current);return 'validating'}
 delete trip.approachSearch;
 if(!current.value){
  // A finite local invalidation retry, not an endless global reset.
  if((current.reason==='local-terrain-changed'||current.reason==='no-path'&&current.rev!==rev)&&
     (trip.approachRestarts??0)<2){
   trip.approachRestarts=(trip.approachRestarts??0)+1;
   remoteApproachNote(trip,'restart',current,current.reason);return 'validating'
  }
  remoteApproachNote(trip,'failed',current,current.reason);return null
 }
 remoteApproachNote(trip,'consumed',current);
 return {...p,name:leg.from,walkingProof:current.value};
}
`;
 let result=source.slice(0,a)+next+source.slice(b);
 const ua=result.indexOf("if(autoTrip.state==='verify-wait'||autoTrip.state==='verify-approach'){"),ub=result.indexOf(" if(autoTrip.state==='resume-connector'){",ua);
 if(ua<0||ub<ua)throw Error('verify branch drift');
 let block=result.slice(ua,ub);
 const tweaks=[
 ["const trip=autoTrip;","const trip=autoTrip;canvas.dataset.busApproachGate='entered';"],
 ["cancelAutoTrip();return","canvas.dataset.busApproachGate='invalid';cancelAutoTrip();return"],
 ["if(document.hidden)return;","if(document.hidden){canvas.dataset.busApproachGate='hidden';return}"],
 ["note(society?.roadClockPaused()===true?","canvas.dataset.busApproachGate='clock';note(society?.roadClockPaused()===true?"],
 ["scheduleQueueSurvey(trip);","canvas.dataset.busApproachGate='queue-survey';scheduleQueueSurvey(trip);"],
 ["const started=startAutoWalk(point,true);","const started=startAutoWalk(point,true);canvas.dataset.busApproachGate=started?'walk-started':'walk-rejected';"],
 ["if(trip.state==='verify-approach'&&trip.longEgress){","if(trip.state==='verify-approach'&&trip.longEgress){canvas.dataset.busApproachGate='remote';"],
 ["if(walkingSheetOpen()||footRoutePaused()){note(","if(walkingSheetOpen()||footRoutePaused()){canvas.dataset.busApproachGate='overlay';note("],
 ["if(target==='validating')return;","if(target==='validating'){canvas.dataset.busApproachGate='remote-pending';return}"],
 ["if(!matchingBusLine(leg)){","canvas.dataset.busApproachGate='connector';if(!matchingBusLine(leg)){"]
 ];
 for(const [oldText,newText] of tweaks){if(block.split(oldText).length!==2)throw Error('verify branch anchor '+oldText);block=block.replace(oldText,()=>newText)}
 result=result.slice(0,ua)+block+result.slice(ub);
 return result
}

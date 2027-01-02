// R1260 original accepted registered moving player source. Dormant.
// No public route, new permission, source watermark or historical all-clear.
import {originalRegisteredMotionPhase,originalRegionalPhasePair,originalShortRegionRect,originalRegionalCells,nativeManifest} from './regional-registered-short-prefix-readiness-r1260.mjs';
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const pose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const samePose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<1e-9;
const exact=(a,b,ks)=>ks.every(k=>Object.is(a?.[k],b?.[k]));
const rawKeys=['cid','generation','caravan','deskEpoch','registeredPriorRoom','registeredPriorX','registeredPriorY','registeredPriorVehicle','registeredPriorOutfit','seen','registeredMotion'];
const ownKeys=[...rawKeys,'registeredAlias','personBody'];
const dry=c=>!c?.waterIncident||c.waterIncident.stage==='cleared'&&!c.waterIncident.recoveryDeparturePending;
function validOwner(p,car,now){
 return p&&K(p.cid)&&N(p.generation,1)&&!p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&!p.ride&&!p.railJourney&&!p.metro2Journey&&!p.tram&&!p.highwayJourney&&!p.busRide&&!p.coastRide&&
  car&&K(car.vehicleInstanceId)&&K(car.plate)&&N(car.purchased)&&car.purchased<=now&&N(car.model)&&N(car.city)&&car.city<63&&N(car.condition,1)&&dry(car)&&
  (car.rentedUntil!==undefined?N(car.rentedUntil,now+1):N(car.insuredUntil,now+1))&&car.vehicleParking?.status==='driving'&&N(car.vehicleParking.revision,1);
}
function matchesCurrent(m,next,detail){
 return m&&K(m.key)&&N(m.seen,1)&&m.seen===next?.seen&&next.room==='street'&&next.vehicle===1&&pose(m.pose)&&m.pose.x===next.x&&m.pose.y===next.y&&
  Number.isFinite(detail?.angle)&&Math.abs(Math.atan2(Math.sin(m.pose.angle-detail.angle),Math.cos(m.pose.angle-detail.angle)))<1e-9;
}
function matchesPrior(m,c){
 return m&&K(m.key)&&N(m.seen,1)&&m.seen===c?.seen&&c.registeredPriorRoom==='street'&&c.registeredPriorVehicle===1&&pose(m.pose)&&m.pose.x===c.registeredPriorX&&m.pose.y===c.registeredPriorY;
}
const shape=p=>Object.freeze({x:p.x,y:p.y,angle:p.angle});
export function originalMovingPairWindow(prior,current,c,next,detail,careerClock,worldMs){
 if(!matchesPrior(prior,c)||!matchesCurrent(current,next,detail)||prior.key!==current.key||careerClock?.worldMs!==worldMs)return null;
 const p=prior.anchorPhase,q=originalRegisteredMotionPhase(current,next.seen,careerClock);
 const win=originalRegionalPhasePair(p,q,next.seen);if(!win||p.seen!==prior.seen)return null;
 return Object.freeze({from:shape(prior.pose),to:shape(current.pose),fromPhase:Object.freeze({...p}),throughPhase:q,window:win});
}
function physicalPair(parkingRuntime,world,car,identity,prior,current,detail,worldMs){
 if(typeof parkingRuntime?.nativePositionGeometry!=='function'||parkingRuntime.parkingMotionKey(car,identity)!==prior.key||prior.key!==current.key)return null;
 const geo=parkingRuntime.nativePositionGeometry(world),style=geo?.fleet?.[car.model]?.[4],dim=geo?.models?.[style];
 if(geo?.world!==world||!style||style!==detail.style||!Array.isArray(dim)||![dim[0],dim[1]].every(x=>Number.isFinite(x)&&x>0)||geo.specialPermit(car.model))return null;
 // Actual normal original Fo accepted *this* pair. Re-run the same owner
 // predicate with exact same original past/current values on current signed
 // native geometry, no interpolated public samples and no fitted path.
 const accepted=parkingRuntime.registeredParkingMotion(car,identity,prior,{room:'street',vehicle:true,driving:true,style,x:current.pose.x,y:current.pose.y,
  angle:detail.angle,seen:current.seen,worldMs},world);
 if(!accepted||accepted.key!==current.key||accepted.seen!==current.seen||!samePose(accepted.pose,current.pose)||
   !geo.clearDriveHull(world,dim,prior.pose.x,prior.pose.y,prior.pose.angle)||
   !geo.sweptDriveGround({x:prior.pose.x,y:prior.pose.y,heading:prior.pose.angle},{x:current.pose.x,y:current.pose.y,heading:current.pose.angle},
    (x,y,h)=>geo.clearDriveHull(world,dim,x,y,h)))return null;
 const radius=Math.ceil(Math.hypot(dim[0],dim[1]))+2;
 if(radius>1024||Math.hypot(current.pose.x-prior.pose.x,current.pose.y-prior.pose.y)>40)return null;
 return Object.freeze({style,bounds:Object.freeze([Math.min(prior.pose.x,current.pose.x)-radius,Math.min(prior.pose.y,current.pose.y)-radius,Math.max(prior.pose.x,current.pose.x)+radius,Math.max(prior.pose.y,current.pose.y)+radius])});
}
// Trusted original private callbacks from the *same* actual current
// registered parking owner. Returned token is bound to the same DB, actor,
// original paired row and actual accepted current request; consumed once.
export function createOriginalAcceptedMovingSweepPreparation({readOwnRow,readMapOwner,readSignedMap,readParking,blockedLegal}={}){
 const stages=new WeakMap();
 async function prepare(env,uid,c,next,detail,careerClock,worldMs){
  try{
   if(!env?.XILE_DB||!K(uid)||typeof readOwnRow!=='function'||typeof readMapOwner!=='function'||typeof readSignedMap!=='function'||typeof readParking!=='function'||typeof blockedLegal!=='function')return null;
   const db=env.XILE_DB,row=await readOwnRow(db,uid);if(!row||!exact(row,c,rawKeys)||!K(row.registeredAlias))return null;
   const person=parse(row.personBody),car=person?.caravan,prior=parse(c.registeredMotion),current=detail?.registeredMotion,ep=parse(row.deskEpoch);
   if(!validOwner(person,car,worldMs)||person.cid!==c.cid||person.generation!==c.generation||blockedLegal(person.armory?.case)||!K(ep?.id)||!N(ep?.worldMs,1))return null;
   const pair=originalMovingPairWindow(prior,current,c,next,detail,careerClock,worldMs);if(!pair)return null;
   const [parking,mapOwner,map]=await Promise.all([readParking(),readMapOwner(env,uid,person,careerClock),readSignedMap(db,[pair.from,pair.to])]);
   if(!parking||!mapOwner||mapOwner.epochId!==ep.id||mapOwner.epochAt!==ep.worldMs||!H(mapOwner.scope)||
    !map||map.pin!==nativeManifest||mapOwner.geometryPin!==map.pin||!H(map.releaseDigest)||!await map.check()||
    !mapOwner.fence||typeof mapOwner.fence.sql!=='string'||!Array.isArray(mapOwner.fence.bind))return null;
   const identity={cid:person.cid,generation:person.generation},shapeProof=physicalPair(parking,map.world,car,identity,prior,current,detail,worldMs);
   if(!shapeProof)return null;
   const latest=await readOwnRow(db,uid);
   if(env.XILE_DB!==db||!exact(latest,row,ownKeys)||!await map.check()||Date.now()<next.seen||Date.now()-next.seen>2000)return null;
   const body=Object.freeze({v:1,cid:person.cid,generation:person.generation,motionKey:current.key,vehicleId:car.vehicleInstanceId,parkingRevision:car.vehicleParking.revision,
    epochId:ep.id,epochAt:ep.worldMs,mapScope:mapOwner.scope,geometryPin:map.pin,releaseDigest:map.releaseDigest,alias:row.registeredAlias,
    style:shapeProof.style,from:pair.from,to:pair.to,fromPhase:pair.fromPhase,throughPhase:pair.throughPhase,bounds:shapeProof.bounds});
   const sourceDigest=await sha(['registered-moving-accepted-original-pair-v1',uid,body]);
   const sweep=Object.freeze({...body,sourceDigest});
   const token=Object.freeze({source:'original-private-registered-moving-sweep-stage-v1',writes:0});
   stages.set(token,{db,uid,row,cKey:Object.freeze(Object.fromEntries(rawKeys.map(k=>[k,c[k]]))),next:Object.freeze({...next}),currentKey:current.key,
    sweep,sourceFence:Object.freeze({sql:mapOwner.fence.sql,bind:Object.freeze([...mapOwner.fence.bind])})});
   return token;
  }catch{return null}
 }
 function take(db,uid,c,next,detail,token){
  if(!token||typeof token!=='object')return null;
  const s=stages.get(token);stages.delete(token);
  const m=detail?.registeredMotion;
  if(!s||s.db!==db||s.uid!==uid||!exact(c,s.cKey,rawKeys)||!exact(next,s.next,['room','x','y','vehicle','seen'])||!matchesCurrent(m,next,detail)||
     m.key!==s.currentKey||!samePose(m.pose,s.sweep.to)||!exact(m.anchorPhase,s.sweep.throughPhase,['v','seen','worldMs','motionMs','clockRevision','rate']))return null;
  // The condition is evaluated only inside the same original outfit
  // statement, after the original presence write. A stale signed map
  // checkpoint or prior alias removes optional evidence, NEVER rejects
  // or rewinds normal original movement/position saving.
  const sql="("+s.sourceFence.sql+") AND EXISTS(SELECT 1 FROM society_entities e WHERE e.kind='people' AND e.entity_id=? AND e.body=?) AND EXISTS(SELECT 1 FROM society_presence p WHERE p.actor=? AND p.alias=? AND p.room='street' AND p.vehicle=1 AND p.x=? AND p.y=? AND p.seen=?)";
  return Object.freeze({sweep:s.sweep,fence:Object.freeze({sql,bind:Object.freeze([...s.sourceFence.bind,uid,s.row.personBody,uid,s.sweep.alias,next.x,next.y,next.seen])})});
 }
 return Object.freeze({prepare,take});
}
// Reading original registered movement after a genuinely committed original
// pair may produce a positive physical sweep, never an all-clear. Current
// production contains no such recorded pair. No fallback to guessed history.
export async function verifyOriginalCommittedMovingSweep(row,scope,parkingRuntime,signedMap,ownerContext){
 try{
  const person=parse(row?.body),detail=parse(row?.detail),car=person?.caravan,m=detail?.registeredMotion,q=m?.acceptedSweep;
  if(!row||!K(row.actor)||!validOwner(person,car,scope.worldMs)||!matchesCurrent(m,{room:row.room,vehicle:row.vehicle,x:row.x,y:row.y,seen:row.seen},detail)||
    !q||q.v!==1||q.cid!==person.cid||q.generation!==person.generation||q.vehicleId!==car.vehicleInstanceId||q.parkingRevision!==car.vehicleParking.revision||
    q.motionKey!==m.key||q.alias!==row.alias||q.epochId!==scope.epochId||q.epochAt!==scope.epochAt||q.geometryPin!==scope.topologyHash||q.releaseDigest!==signedMap.releaseDigest||
    q.geometryPin!==signedMap.pin||!ownerContext||ownerContext.scope!==q.mapScope||ownerContext.epochId!==q.epochId||ownerContext.epochAt!==q.epochAt||ownerContext.geometryPin!==q.geometryPin||ownerContext.clockRevision!==scope.clockRevision||q.style!==detail.style||!H(q.sourceDigest)||!samePose(q.to,m.pose)||!exact(q.throughPhase,m.anchorPhase,['v','seen','worldMs','motionMs','clockRevision','rate'])||
    !originalRegionalPhasePair(q.fromPhase,q.throughPhase,row.seen)||q.throughPhase.clockRevision!==scope.clockRevision||!await signedMap.check())return null;
  const {sourceDigest,...body}=q;
  if(sourceDigest!==await sha(['registered-moving-accepted-original-pair-v1',row.actor,body]))return null;
  const prior={key:q.motionKey,seen:q.fromPhase.seen,pose:q.from,anchorPhase:q.fromPhase};
  const p=physicalPair(parkingRuntime,signedMap.world,car,{cid:person.cid,generation:person.generation},prior,m,detail,q.throughPhase.worldMs);
  if(!p||JSON.stringify(p.bounds)!==JSON.stringify(q.bounds)||!await signedMap.check())return null;
  return Object.freeze({bounds:p.bounds,from:shape(q.from),to:shape(q.to),fromRealMs:q.fromPhase.seen,throughRealMs:q.throughPhase.seen,
   fromMotionMs:q.fromPhase.motionMs,motionMs:q.throughPhase.motionMs,sourceDigest,complete:false,committable:false});
 }catch{return null}
}

// Exact prior #2401 registered-moving positive read, now checking the
// original accepted two-frame evidence rather than guessing a historic
// route from a current pose. Original society_nearby index is reused.
export const movingSweepSQL="SELECT p.actor,p.alias,p.room,p.x,p.y,p.vehicle,p.seen,o.detail,e.revision,e.body FROM society_presence p JOIN society_outfits o ON o.actor=p.actor JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor WHERE p.room='street' AND p.vehicle=1 AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? AND p.seen BETWEEN ? AND ? AND json_extract(e.body,'$.caravan.vehicleParking.status')='driving' ORDER BY p.actor LIMIT 129";
const stopped=code=>Object.freeze({source:'registered-moving-current-region-review-v1',code,complete:false,committable:false,writes:0});
const clockOK=c=>c?.source==='formal-committed-processed-clock-v1'&&c.ok===true&&c.paused===false&&c.readyForActualActivities===true&&K(c.epochId)&&N(c.epochAt,1)&&N(c.worldVersion,1)&&N(c.processedWorldMs,c.epochAt)&&N(c.authoritativeWorldMs,c.processedWorldMs)&&N(c.clockRevision);
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
export function createOriginalRegisteredMovingSourceReview({readPrivateStage,readProcessedClock,readMapOwner,readSignedMap,readParking}={}){
 const tokens=new WeakMap();
 async function read(env,uid,stageToken){
  try{
   if(!env?.XILE_DB?.batch||!K(uid)||typeof readPrivateStage!=='function'||typeof readProcessedClock!=='function'||typeof readMapOwner!=='function'||typeof readSignedMap!=='function'||typeof readParking!=='function')return stopped('original-private-moving-owners-missing');
   const db=env.XILE_DB,stage=readPrivateStage(stageToken),head=stage?.s?.head;
   if(stageToken?.source!=='world63-registered-drive-short-raw-prefix-review-v1'||stageToken.committable!==false||stage?.env!==env||stage.uid!==uid||
     !head||head.geometryPin!==nativeManifest||stage.map?.pin!==nativeManifest||!H(stage.map.releaseDigest)||!await stage.map.check())return stopped('original-private-signed-stage-missing');
   const phase=originalRegionalPhasePair(stage.s.motion?.anchorPhase,stage.originalRequestPhase,stage.envelope.now);
   if(!phase)return stopped('original-server-phase-unavailable');
   const clock=await readProcessedClock(env);
   if(!clockOK(clock)||clock.epochId!==head.epochId||clock.epochAt!==head.epochWorldMs||clock.clockRevision!==phase.clockRevision)return stopped('original-processed-scope-unavailable');
   const geo=stage.s.parking.nativePositionGeometry(stage.map.world),rect=originalShortRegionRect(stage.envelope.steps,geo.models[stage.s.style]),cells=rect&&originalRegionalCells(stage.map.world,rect);
   if(!cells)return stopped('native-short-region-unavailable');
   const scope=Object.freeze({epochId:clock.epochId,epochAt:clock.epochAt,worldVersion:clock.worldVersion,worldMs:clock.processedWorldMs,clockRevision:clock.clockRevision,topologyHash:nativeManifest});
   // Conservative search includes real moving endpoint plus <=40 original
   // segment and <=1024 native hull. Never use a guessed display car.
   const readAt=Date.now();if(readAt<phase.throughRealMs||readAt-phase.throughRealMs>2000)return stopped('original-moving-window-expired');
   const search=[rect[0]-1536,rect[2]+1536,rect[1]-1536,rect[3]+1536,phase.fromRealMs,readAt];
   const query=async()=>{const q=await db.prepare(movingSweepSQL).bind(...search).all();return q.success===true&&Array.isArray(q.results)?q.results:null};
   const first=await query();if(!first||first.length>128)return stopped('original-moving-source-saturated-or-unavailable');
   const focus=[{x:Math.floor((rect[0]+rect[2])/2),y:Math.floor((rect[1]+rect[3])/2)},...first.map(r=>({x:r.x,y:r.y}))];
   // Provider's exact 112-focus cap remains; never silently trim a roster.
   if(focus.length>112)return stopped('original-signed-moving-map-window-exceeded');
   const [parking,map]=await Promise.all([readParking(),readSignedMap(db,focus)]);
   if(!map||map.pin!==stage.map.pin||map.releaseDigest!==stage.map.releaseDigest||!await map.check()||!parking)return stopped('original-signed-moving-map-unavailable');
   const positive=[];let unknown=0;
   for(const row of first){
    const person=parse(row.body),m=parse(row.detail)?.registeredMotion;
    // This observer's exact original title is the moving subject, not its
    // own obstacle. Do not exclude any other role/title or another actor.
    if(row.actor===uid&&person?.cid===head.cid&&person?.generation===head.generation&&m?.key===head.motionKey)continue;
    const owner=person&&await readMapOwner(env,row.actor,person,stage.s.clock);
    const p=await verifyOriginalCommittedMovingSweep(row,scope,parking,map,owner);
    if(!p){unknown++;continue}
    if(p.throughRealMs>=phase.fromRealMs&&p.fromRealMs<=phase.throughRealMs&&p.motionMs>=phase.fromMotionMs&&p.fromMotionMs<=phase.motionMs&&intersects(p.bounds,rect))
     positive.push(Object.freeze({actor:row.actor,...p}));
   }
   const second=await query(),latest=await readProcessedClock(env);
   if(env.XILE_DB!==db||!second||JSON.stringify(second)!==JSON.stringify(first)||!clockOK(latest)||
    !exact(latest,clock,['epochId','epochAt','worldVersion','processedWorldMs','clockRevision'])||!await map.check()||
    !await stage.map.check()||Date.now()<phase.throughRealMs||Date.now()-phase.throughRealMs>2000)return stopped('original-moving-source-changed-or-expired');
   const sourceDigest=await sha(['registered-moving-current-comparison-v1',scope,rect,phase,map.pin,map.releaseDigest,first,positive]);
   const result=Object.freeze({source:'registered-moving-current-region-review-v1',code:'real-original-accepted-positive-only',
    positiveCount:positive.length,unknownCount:unknown,complete:false,committable:false,writes:0});
   tokens.set(result,{db,uid,scope,rect,phase,positive:Object.freeze(positive),sourceDigest,missing:'original-complete-ordinary-family-public-traffic-source-generation-and-registered-lease'});
   return result;
  }catch{return stopped('original-moving-source-review-unavailable')}
 }
 function take(token){const p=tokens.get(token);tokens.delete(token);return p??null}
 return Object.freeze({read,take});
}

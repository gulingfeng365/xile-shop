// R1260 original signed registered ordinary vehicle recovery source preparation.
// No public route, no database write, no executable commit when dynamic source
// authority is absent. Client samples are prospective only.

const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):null}catch{return null}};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const samePose=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&Number.isFinite(a.angle)&&Number.isFinite(b.angle)&&angle(a.angle,b.angle)<1e-9;
const validPose=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
const sameFrame=(a,b)=>a&&b&&a.protocol===b.protocol&&a.revision===b.revision&&a.rate===b.rate&&a.paused===false&&b.paused===false;
const boxesFor=(a,b)=>[Math.min(a.x,b.x)-1536,Math.max(a.x,b.x)+1536,Math.min(a.y,b.y)-1536,Math.max(a.y,b.y)+1536];
const maxAge=320000;
function stepCount(from,to){return Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/32),Math.ceil(angle(from.angle,to.angle)/.8))}
function sweep(geo,dim,from,to){
 const turn=Math.atan2(Math.sin(to.angle-from.angle),Math.cos(to.angle-from.angle));
 const count=stepCount(from,to);
 if(count>75||!geo.clearDriveHull(geo.world,dim,from.x,from.y,from.angle))return false;
 let at={x:from.x,y:from.y,heading:from.angle};
 for(let i=1;i<=count;i++){
  const f=i/count,next={x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f,heading:from.angle+turn*f};
  if(!geo.sweptDriveGround(at,next,(x,y,a)=>geo.clearDriveHull(geo.world,dim,x,y,a)))return false;
  at=next;
 }
 return true
}
// Map prefetch focus is not path simplification. Choose only actual source
// endpoint coordinates for neighbourhood loading; the full immutable path
// is still swept at every actual step/microstep against the signed map.
// If any hull is outside verified loaded coverage, the original solver fails.
function mapFocusPoints(envelope){
 const out=[];
 for(const p of [envelope.binding.pose,...envelope.steps.map(x=>x.to)]){
  if(!out.some(q=>Math.abs(q.x-p.x)<=3000&&Math.abs(q.y-p.y)<=3000))out.push({x:p.x,y:p.y});
  if(out.length>112)return null;
 }
 return out
}

// Pure source contract: only actual adjacent client observations are
// proposed. No generated intermediate public point, no authority receipt.
export function verifyExactShortRawSegments(geo,dim,steps){
 if(!geo?.world||!dim||!Array.isArray(steps)||!steps.length||steps.length>256)return null;
 const segments=[];let prior=null;
 for(const step of steps){
  if(!validPose(step.from)||!validPose(step.to)||step.seq!==segments.length+1||prior&&!samePose(prior,step.from))return null;
  const from=step.from,to=step.to;
  if(Math.hypot(to.x-from.x,to.y-from.y)>40||angle(from.angle,to.angle)>1.6+1e-9||!geo.clearDriveHull(geo.world,dim,from.x,from.y,from.angle)||
   !geo.sweptDriveGround({x:from.x,y:from.y,heading:from.angle},{x:to.x,y:to.y,heading:to.angle},
    (x,y,h)=>geo.clearDriveHull(geo.world,dim,x,y,h)))return null;
  segments.push(Object.freeze({seq:step.seq,bounds:Object.freeze(boxesFor(from,to))}));prior=to;
 }
 return Object.freeze(segments);
}

// The worker constructs these references from its original private closures,
// not from HTTP bodies. Do not expose raw rows or geometry providers.
export function createRegisteredDriveRecoveryPreparation({readOwnRow,readClock,scopeFor,readMapOwner,readSignedMap,readParking,blockedLegal,validateEnvelope,validateRawEnvelope,takeOriginalAcceptedWrite}={}){
 const staged=new WeakMap;
 async function readHead(env,uid,allowSameStamp=false){
  if(!env?.XILE_DB||typeof uid!=='string'||!uid)return null;
  const clock=await readClock(env),row=await readOwnRow(env.XILE_DB,uid),person=parse(row?.personBody),car=person?.caravan,motion=parse(row?.registeredMotion),ep=parse(row?.deskEpoch);
  if(!clock||clock.paused!==false||clock.protocol!=='world63-dual-phase-v1'||!N(clock.worldMs)||!N(clock.revision)||!N(clock.motionMs)||
    !person||person.cid!==row.cid||person.generation!==row.generation||typeof row.cid!=='string'||!row.cid||!N(row.generation)||row.generation<1||
    person.suspended||person.incident||person.deceased||person.lifeStatus==='deceased'||blockedLegal(person.armory?.case)||
    person.ride||person.highwayJourney||person.railJourney||person.metro2Journey||person.tram||person.busRide||person.coastRide||person.flight?.until>clock.worldMs||
    !car||typeof car.vehicleInstanceId!=='string'||!car.vehicleInstanceId||typeof car.plate!=='string'||!car.plate||!N(car.purchased)||car.purchased>clock.worldMs||
    !N(car.condition)||!car.condition||!N(car.city)||car.city>=63||!N(car.model)||car.waterIncident&&!(car.waterIncident.stage==='cleared'&&!car.waterIncident.recoveryDeparturePending)||
    car.vehicleParking?.status!=='driving'||!N(car.vehicleParking.revision)||!car.vehicleParking.revision||
    !motion||!N(motion.seen)||!motion.seen||!validPose(motion.pose)||!ep||!N(ep.worldMs)||!ep.worldMs||typeof ep.id!=='string'||
    row.registeredPriorRoom!=='street'||row.registeredPriorVehicle!==1||row.registeredPriorX!==motion.pose.x||row.registeredPriorY!==motion.pose.y||
    !(row.seen===motion.seen||row.seen===0)||typeof row.registeredPriorOutfit!=='string'||typeof row.registeredAlias!=='string')return null;
  const now=Date.now();if(now<motion.seen||!allowSameStamp&&now===motion.seen||now-motion.seen>maxAge)return null;
  const accessKind=car.rentedUntil!==undefined?'rental':'insured',accessExpires=accessKind==='rental'?car.rentedUntil:car.insuredUntil;
  if(!N(accessExpires)||accessExpires<=clock.worldMs)return null;
  const parking=await readParking(),mapOwner=await readMapOwner(env,uid,person,clock),map=await readSignedMap(env.XILE_DB,[motion.pose]);
  if(!parking||!mapOwner||!map||!H(map.pin)||mapOwner.geometryPin!==map.pin||mapOwner.epochId!==ep.id||mapOwner.epochAt!==ep.worldMs||!await map.check())return null;
  const geo=parking.nativePositionGeometry(map.world),style=geo.fleet[car.model]?.[4],dim=geo.models[style];
  if(!style||!dim||geo.specialPermit(car.model)||parking.parkingMotionKey(car,person)!==motion.key||
    !samePose(parking.verifiedParkingResume(car,person,motion,map.world),motion.pose))return null;
  const scope=await scopeFor(env.XILE_DB,uid,{generation:person.generation},{request_id:ep.id,world_ms:ep.worldMs});
  if(!H(scope))return null;
  const titleKey=JSON.stringify([car.city,car.model,car.purchased,car.plate,accessKind==='rental'?accessExpires:null]);
  const priorRowHash=await sha(['registered-drive-paired-row-v1',uid,row.personBody,row.caravan,row.registeredPriorRoom,row.registeredPriorX,row.registeredPriorY,row.registeredPriorVehicle,row.seen,row.registeredAlias,row.registeredPriorOutfit,row.deskEpoch]);
  const anchorRef=await sha(['registered-drive-path-anchor-v1',uid,scope,priorRowHash,map.pin,map.releaseDigest,mapOwner.fence.bind,motion.key,motion.seen]);
  const head=Object.freeze({anchorRef,cid:person.cid,generation:person.generation,vehicleInstanceId:car.vehicleInstanceId,
    accessKind,accessExpires,titleKey,motionKey:motion.key,revision:car.vehicleParking.revision,scope,epochId:ep.id,epochWorldMs:ep.worldMs,
    geometryPin:map.pin,priorRowHash,seen:motion.seen,pose:Object.freeze({...motion.pose}),topSpeed:geo.fleet[car.model][1]});
  return {row,person,car,motion,ep,clock,mapOwner,map,head,style,parking};
 }
 function sameReadRow(a,b){
  return !!a&&!!b&&['personBody','cid','generation','caravan','deskEpoch','registeredAlias','seen','registeredPriorRoom','registeredPriorX','registeredPriorY','registeredPriorVehicle','registeredPriorOutfit','registeredMotion'].every(k=>Object.is(a[k],b[k]));
 }
 function publicAnchor(s){
  const {anchorRef,scope,cid,generation,revision,geometryPin,pose,seen}=s.head;
  return Object.freeze({source:'world63-own-registered-drive-path-anchor-v1',anchorRef,scope,cid,generation,revision,geometryPin,
   pose,ageMs:Date.now()-seen,expiresAfterMs:maxAge,authority:'comparison-only',writes:0});
 }
 async function readAnchor(env,uid){const s=await readHead(env,uid);return s?publicAnchor(s):null}
 // Only the original Worker private paired-CAS closure can consume its
 // WeakMap proof; this factory never accepts a client-shaped proof. The
 // source frame sequence is a correlation value tied to the same accepted
 // request, not an authorization or a server time.
 async function readAcceptedAnchor(env,uid,acceptedResult){
  const proof=takeOriginalAcceptedWrite?.(env?.XILE_DB,uid,acceptedResult);
  if(!env?.XILE_DB||!proof||proof.db!==env.XILE_DB||proof.actor!==uid||!N(proof.frameSeq)||!N(proof.seen)||!validPose(proof.pose))return null;
  const s=await readHead(env,uid,true);
  if(!s||s.head.cid!==proof.cid||s.head.generation!==proof.generation||s.row.registeredAlias!==proof.alias||
    s.row.caravan!==proof.caravan||s.row.deskEpoch!==proof.deskEpoch||s.row.seen!==proof.seen||
    s.motion.seen!==proof.seen||s.motion.key!==proof.motionKey||!samePose(s.head.pose,proof.pose))return null;
  // Do not label a superseded current head as the accepted one after the
  // asynchronous signed owner read. A later mutation invalidates the
  // opaque anchor and must fail its original paired-row CAS as well.
  if(!await s.map.check()||!sameReadRow(s.row,await readOwnRow(env.XILE_DB,uid)))return null;
  const anchor=publicAnchor(s);
  return Object.freeze({anchor,acceptedAnchor:Object.freeze({source:'world63-own-registered-drive-anchor-accepted-v1',
   anchorRef:anchor.anchorRef,scope:anchor.scope,cid:anchor.cid,generation:anchor.generation,revision:anchor.revision,
   geometryPin:anchor.geometryPin,frameSeq:proof.frameSeq,pose:anchor.pose})});
 }
 async function prepareStaticPath(env,uid,request,protocol='v1'){
  const s=await readHead(env,uid);if(!s)return null;
  const validator=protocol==='v1'?validateEnvelope:protocol==='raw-v2'?validateRawEnvelope:null;
  if(typeof validator!=='function')return null;
  let envelope;try{envelope=validator(s.head,request,{now:Date.now()})}catch{return null}
  if(!envelope)return null;
  // Separate bounded geometry CPU, never trim a trace to get it accepted.
  if(envelope.steps.reduce((n,step)=>n+stepCount(step.from,step.to),0)>1024)return null;
  const focus=mapFocusPoints(envelope);if(!focus)return null;
  const map=await readSignedMap(env.XILE_DB,focus);
  if(!map||map.pin!==s.map.pin||map.releaseDigest!==s.map.releaseDigest||!await map.check())return null;
  const geo=s.parking.nativePositionGeometry(map.world),dim=geo.models[s.style],segments=[];
  if(!dim)return null;
  for(const step of envelope.steps){
   if(!sweep(geo,dim,step.from,step.to))return null;
   segments.push(Object.freeze({seq:step.seq,bounds:Object.freeze(boxesFor(step.from,step.to))}));
  }
  const next=await readHead(env,uid);
  if(!next||next.head.anchorRef!==s.head.anchorRef||!sameFrame(s.clock,next.clock)||next.clock.worldMs>=s.head.accessExpires||
    !await map.check())return null;
  // No status/receipt implying movement. Geometry cannot prove actual
  // historic traffic, collision, closures, or all regional source fences.
  const token=Object.freeze({source:'world63-registered-drive-static-path-review-v1',staticGeometryVerified:true,
   dynamicCoverageVerified:false,committable:false,readyForRelease:false,protocol,segments:segments.length,writes:0});
  staged.set(token,{uid,env,s:next,envelope,segments:Object.freeze(segments),map});
  return token
 }
 // Short original heartbeat repair: each actual submitted raw physics
 // substep must itself satisfy the existing z3 original 40u/turn bound.
 // Unlike generic static review, no synthetic intermediate endpoint is
 // created. The original server real elapsed and whole path length retain
 // the original 5s and 2400u ceilings; this remains uncommittable without
 // the actual dynamic path owner and original atomic full-region lease.
 async function prepareShortRawPrefix(env,uid,request){
  const s=await readHead(env,uid);if(!s||typeof validateRawEnvelope!=='function')return null;
  const now=Date.now();if(now-s.head.seen>5000)return null;
  let envelope;try{envelope=validateRawEnvelope(s.head,request,{now})}catch{return null}
  if(!envelope||envelope.totalDistance>Math.min(2400,(s.head.topSpeed*1.15+20)*(now-s.head.seen)/1000+12))return null;
  const focus=mapFocusPoints(envelope);if(!focus)return null;
  const map=await readSignedMap(env.XILE_DB,focus);
  if(!map||map.pin!==s.map.pin||map.releaseDigest!==s.map.releaseDigest||!await map.check())return null;
  const geo=s.parking.nativePositionGeometry(map.world),dim=geo.models[s.style];if(!dim)return null;
  const segments=verifyExactShortRawSegments(geo,dim,envelope.steps);if(!segments)return null;
  const next=await readHead(env,uid);
  if(!next||next.head.anchorRef!==s.head.anchorRef||!sameFrame(s.clock,next.clock)||next.clock.worldMs>=s.head.accessExpires||Date.now()-s.head.seen>5000||!await map.check())return null;
  const token=Object.freeze({source:'world63-registered-drive-short-raw-prefix-review-v1',staticGeometryVerified:true,
   dynamicCoverageVerified:false,committable:false,readyForRelease:false,segments:segments.length,writes:0});
  staged.set(token,{uid,env,s:next,envelope,segments,map});return token;
 }
 // This is deliberately a private source-stage handoff. The original CAS
 // needs a complete original vehicle-specific dynamic coverage/lease owner;
 // no HTTP body or static token can manufacture that missing authority.
 function readPrivateStage(token){return staged.get(token)??null}
 return Object.freeze({readAnchor,readAcceptedAnchor,prepareStaticPath,prepareShortRawPrefix,readPrivateStage})
}

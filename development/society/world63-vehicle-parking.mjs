import {fleet,permitted,specialPermit} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {parkingBays,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {clearDriveHull,sweptDriveGround,pickupDoorPoint,vehicleDoor} from '../../site/city2d-drive-ground.js';
import {blocker} from '../../site/city2d-geometry.js';
import {wetVehicle} from './world63-vehicle-water.mjs';
let map,registeredDepotChooser=chooseRegisteredDepotBay;
// Packed production binds the same currently published authoritative depot chooser.
export function bindRegisteredDepotChooser(chooser){if(typeof chooser!=='function')throw TypeError('registered depot chooser');registeredDepotChooser=chooser}
const realMap=()=>map??=expand(region(simulate(0)),0,()=>{});
// Read-only original vehicle geometry for native position observations.
export function nativePositionGeometry(world=realMap()){
 return {fleet,specialPermit,models,vehicleDoor,clearDriveHull,sweptDriveGround,world};
}
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>Number.isFinite(n),angle=a=>Math.atan2(Math.sin(a),Math.cos(a)),turn=(a,b)=>Math.abs(angle(a-b));
const pose=q=>q&&Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y)&&finite(q.angle)?{x:q.x,y:q.y,angle:angle(q.angle)}:null;
const same=(a,b,t=4)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<=t&&turn(a.angle,b.angle)<=.12;
const style=car=>fleet[car?.model]?.[4];
function eligible(car,now){
 return !!(car&&style(car)&&!specialPermit(car.model)&&typeof car.plate==='string'&&natural(car.purchased)&&car.purchased<=now&&natural(car.condition)&&car.condition>0&&!wetVehicle(car)&&!car.waterIncident?.recoveryDeparturePending&&
  (car.rentedUntil!==undefined?natural(car.rentedUntil)&&car.rentedUntil>now:natural(car.insuredUntil)&&car.insuredUntil>now))
}
function record(car){
 const q=car?.vehicleParking;
 return q&&['parked','stopped','driving'].includes(q.status)&&natural(q.revision)&&q.revision>0&&natural(q.at)&&pose(q.pose)?q:null
}
function titleIdentity(car,identity){return [typeof identity?.cid==='string'?identity.cid:null,identity?.generation??1,car.vehicleInstanceId??null,car.plate,car.purchased,car.model,car.city]}
export function parkingMotionKey(car,identity){
 const q=record(car);
 if(q?.status!=='driving'||!Number.isSafeInteger(identity?.generation??1))return null;
 return JSON.stringify([...titleIdentity(car,identity),q.revision])
}
function dryHull(world,car,p){const dim=models[style(car)];return !!(p&&dim&&world.at(p.x,p.y)&&clearDriveHull(world,dim,p.x,p.y,p.angle))}
function doorAt(world,car,p,exiting=false,open=()=>true){
 const dim=models[style(car)];
 // Check each exit at the rounded point persisted in the pedestrian head.
 // Otherwise a nearer road-side door can mask a walkable opposite shoulder.
 return p&&dim&&pickupDoorPoint({x:p.x,y:p.y,heading:p.angle},p.x,p.y,{
  halfWidth:dim[1],walkable:(x,y)=>!blocker('street',x,y,world,true)&&
   (!exiting||parkingFootLegal(world,[Math.round(x),Math.round(y)],exiting==='roadside'))&&open(x,y),
  clear:(x,y,a)=>clearDriveHull(world,dim,x,y,a)})
}
function initialAnchor(world,car){
 const a=registeredDepotChooser(world,{city:car.city,model:car.model});
 return a.ok?{x:Math.round(a.pickup.x),y:Math.round(a.pickup.y),angle:a.pickup.heading}:null
}
function actualAnchor(world,car){
 const q=record(car);
 if(q?.status==='parked'||q?.status==='stopped')return pose(q.pose);
 if(car?.vehicleParking&&!q)return null; // malformed stored record never becomes a new default
 if(q)return null;
 return initialAnchor(world,car)
}
function bayContains(p,m,b){
 const a=turn(p.angle,b.heading),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),dx=p.x-b.x,dy=p.y-b.y,u=dx*Math.cos(b.heading)+dy*Math.sin(b.heading),v=-dx*Math.sin(b.heading)+dy*Math.cos(b.heading);
 return a<=.18&&Math.abs(u)+m[0]*c+m[1]*s<=b.length/2&&Math.abs(v)+m[0]*s+m[1]*c<=b.width/2
}
export function legalRegisteredPark(world,car,p){
 if(!dryHull(world,car,p)||!doorAt(world,car,p))return null;
 const tile=world.at(p.x,p.y),m=models[style(car)];
 if(tile.network?.tunnel)return null;
 const authored=registeredDepotChooser(world,{city:car.city,model:car.model});
 if(authored.ok&&bayContains(p,m,authored.pickup))return {kind:'depot',key:authored.pickup.key};
 for(const b of parkingBays(tile)){
  const q={x:tile.x+b.x,y:tile.y+b.y,heading:b.dir===1?0:Math.PI,length:b.length,width:44};
  if(bayContains(p,m,q))return {kind:'marked-street',key:'street:'+tile.x+':'+tile.y+':'+b.x+':'+b.y}
 }
 return null
}
function previousMotion(car,identity,previous){
 const key=parkingMotionKey(car,identity);
 return key&&previous?.key===key&&natural(previous.seen)&&pose(previous.pose)?previous:null
}
function retiredSameTitleMotion(car,identity,previous){
 if(!previous||!natural(previous.seen)||!pose(previous.pose)||typeof previous.key!=='string')return false;
 try{const key=JSON.parse(previous.key),prefix=titleIdentity(car,identity),q=record(car);
 return Array.isArray(key)&&key.length===prefix.length+1&&prefix.every((item,i)=>item===key[i])&&natural(key.at(-1))&&q?.status==='driving'&&key.at(-1)<q.revision
 }catch{return false}
}
function trustedDeparture(car,identity,previous){
 const q=record(car);
 if(q?.status!=='driving')return null;
 const m=previousMotion(car,identity,previous);
 if(m)return pose(m.pose);
 // The committed departure itself is authoritative before the first movement
 // heartbeat; a valid retired same-title revision cannot restore its old pose.
 // Corrupt/wrong-identity/wrong-title evidence never becomes a fallback grant.
 return previous==null||retiredSameTitleMotion(car,identity,previous)?pose(q.pose):null
}
function sameProof(a,b){
 return !!a&&!!b&&['source','uid','actorCid','actorGeneration','epochId','epochAt','topologyHash','receiptRevision','receiptId'].every(k=>a[k]===b[k])&&Array.isArray(a.position)&&Array.isArray(b.position)&&a.position[0]===b.position[0]&&a.position[1]===b.position[1]
}
const proofRef=q=>q&&{source:q.source,epochId:q.epochId,epochAt:q.epochAt,receiptId:q.receiptId,receiptRevision:q.receiptRevision};
const sameProofRef=(a,b)=>!!a&&!!b&&['source','epochId','epochAt','receiptId','receiptRevision'].every(k=>a[k]===b[k]);
function parkingFootHead(car,identity){
 const q=record(car),h=q?.footHead;
 if(!['parked','stopped'].includes(q?.status)||!h||h.title!==JSON.stringify(titleIdentity(car,identity))||h.parkingRevision!==q.revision||!natural(h.seq)||!natural(h.realMs)||!Array.isArray(h.position)||h.position.length!==2||!h.position.every(Number.isSafeInteger)||typeof h.receiptId!=='string'||!h.receiptId)return null;
 return h
}
function parkingFootLegal(world,point,ordinaryRoad=false){
 const t=world.at(...point);
 return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',...point,world,true)&&(ordinaryRoad||pedestrianRoadPlace(t,...point)!=='road')
}
function parkingFootSegment(world,from,to,ordinaryRoad=false){
 if(!parkingFootLegal(world,from,ordinaryRoad)||!parkingFootLegal(world,to,ordinaryRoad))return false;
 const n=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/2));
 for(let i=1;i<n;i++)if(!parkingFootLegal(world,[Math.round(from[0]+(to[0]-from[0])*i/n),Math.round(from[1]+(to[1]-from[1])*i/n)],ordinaryRoad))return false;
 return true
}
function ownParkingFootProof(car,id,identity,spot){
 const h=parkingFootHead(car,identity),q=spot?.parkingContext;if(!h||!q||h.epochId!==q.epochId||h.epochAt!==q.epochAt||h.topologyHash!==q.topologyHash)return null;
 return {source:'server-owned-parking-foot',uid:id,actorCid:identity.cid,actorGeneration:identity.generation,position:h.position.slice(),room:'street',epochId:h.epochId,epochAt:h.epochAt,topologyHash:h.topologyHash,receiptRevision:h.seq,receiptId:h.receiptId}
}
function footAtDoor(world,car,id,identity,anchor,spot,preview=false){
 const mapped=spot?.footAuthority?.source==='server-owned-reviewed-map-foot',local=mapped?null:ownParkingFootProof(car,id,identity,spot),q=local??spot?.footAuthority,dim=models[style(car)];
 if(!q||!local&&!mapped&&q.source!==(preview?'server-owned-motion-preview':'server-owned-motion-receipt')||q.uid!==id||q.actorCid!==identity.cid||q.actorGeneration!==identity.generation||q.room!=='street'||!natural(q.receiptRevision)||typeof q.receiptId!=='string'||!q.receiptId||!local&&!/^[a-f0-9]{64}$/.test(q.topologyHash)||!Array.isArray(q.position)||q.position.length!==2||!q.position.every(mapped?Number.isFinite:Number.isSafeInteger)||!dim||!anchor)return null;
 const [x,y]=q.position;
 if(!vehicleDoor({x:anchor.x,y:anchor.y,heading:anchor.angle},x,y,{halfWidth:dim[1],walkable:(u,v)=>!blocker('street',u,v,world,true),clear:(u,v,a)=>clearDriveHull(world,dim,u,v,a)}))return null;
 // The raw feed is only an additional compatibility check, never the proof.
 if(!preview&&(spot.room!=='street'||!!spot.vehicle||!natural(spot.seen)||Math.hypot(spot.x-x,spot.y-y)>8))return null;
 return {source:local?'server-owned-parking-foot':mapped?'server-owned-reviewed-map-foot':'server-owned-motion-receipt',uid:q.uid,actorCid:q.actorCid,actorGeneration:q.actorGeneration,epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash,position:q.position.slice(),receiptRevision:q.receiptRevision,receiptId:q.receiptId}
}

// Position hints become a server-owned parking continuity record only from a
// committed departure anchor. No client supplied coordinates in park commands.
export function registeredParkingMotion(car,identity,previous,input,world=realMap()){
 const q=record(car),key=parkingMotionKey(car,identity),prior=previousMotion(car,identity,previous);
 if(!key||!q||!prior&&previous!=null&&!retiredSameTitleMotion(car,identity,previous))return null;
 if(!input?.vehicle||input.room!=='street'||!input.driving)return prior;
 const p=pose(input),seen=input.seen;
 if(!eligible(car,input.worldMs)||input.style!==style(car)||!natural(seen)||!dryHull(world,car,p))return prior;
 const anchor=prior?.pose??q.pose;
 if(!prior){if(!same(p,anchor))return null}
 else{
  const elapsed=seen-prior.seen,distance=Math.hypot(p.x-anchor.x,p.y-anchor.y);
  if(elapsed<0||elapsed>5000&&!same(p,anchor)||elapsed<=5000&&distance>Math.min(2400,(fleet[car.model][1]*1.15+20)*elapsed/1000+12))return prior;
  if((distance>0||turn(p.angle,anchor.angle)>1e-6)&&!sweptDriveGround({x:anchor.x,y:anchor.y,heading:anchor.angle},{x:p.x,y:p.y,heading:p.angle},(x,y,a)=>dryHull(world,car,{x,y,angle:a})))return prior
 }
 const stationary=prior&&same(p,prior.pose,1.5)?(natural(prior.stationarySince)?prior.stationarySince:prior.seen):seen;
 return {key,seen,pose:p,stationarySince:stationary}
}
export function verifiedParkingResume(car,identity,previous,world=realMap()){
 const p=trustedDeparture(car,identity,previous);
 return p&&dryHull(world,car,p)&&doorAt(world,car,p)?p:null
}
function footprintOverlap(a,m,b,n){
 const c=Math.cos(a.angle),s=Math.sin(a.angle),r=Math.cos(b.angle),t=Math.sin(b.angle),dx=a.x-b.x,dy=a.y-b.y;
 const rad=(x,y,L,W,u,v)=>L*Math.abs(x*u+y*v)+W*Math.abs(-x*v+y*u);
 return [[c,s],[-s,c],[r,t],[-t,r]].every(([x,y])=>Math.abs(dx*x+dy*y)<rad(x,y,m[0],m[1],c,s)+rad(x,y,n[0],n[1],r,t)+2)
}
export function vehicleParkingAction(s,id,p,a,spot,peers,check,world=realMap()){
 const car=p.caravan,model=fleet[car?.model],identity={cid:p.cid,generation:p.generation??1};
 check(a&&Object.keys(a).every(k=>['type','op','request','scope','plate','purchased','pickupId','direction','expectedSeq','resumeSeated'].includes(k))&&(!Object.hasOwn(a,'resumeSeated')||a.op==='preparePickup'&&a.resumeSeated===true)&&['preparePickup','depart','park','footStep','startArrivalFoot'].includes(a.op),'停车命令必须使用真实车辆位置');
 check(eligible(car,s.now)&&model&&car.plate===a.plate&&car.purchased===a.purchased&&permitted(car.model,p,s.firms[p.firm])&&!p.ride&&!p.highwayJourney&&!p.railJourney&&!p.metro2Journey&&!p.tram,'当前登记车或驾驶资格已变更');
 const point=pose(spot),prior=record(car),motion=previousMotion(car,identity,spot?.registeredMotion);
 if(a.op==='startArrivalFoot'){
  const q=spot?.arrivalAuthority;
  check(q&&q.source==='server-committed-rail-arrival'&&q.uid===id&&q.actorCid===identity.cid&&q.actorGeneration===identity.generation&&q.city===car.city&&natural(spot.serverNow)&&spot.room===q.room&&!spot.vehicle&&Math.hypot(spot.x-420,spot.y-499)<=24,'请在真实到站后走到站厅出口，方可建立正式停车步行起点');
  check(!prior||prior.status==='parked'&&!prior.footHead&&!prior.pickup,'已有正式停车步行或车辆正在驾驶，不改变其位置');
  check(prior?.arrivalUsed!==q.arrivalId&&parkingFootLegal(world,q.position),'该到站记录已使用或出口暂不可通行');
  const anchor=actualAnchor(world,car);
  check(anchor&&dryHull(world,car,anchor)&&doorAt(world,car,anchor),'车辆原正式停车位尚未核验');
  const base=prior??{status:'parked',pose:anchor,at:s.now,revision:1};
  car.vehicleParking={...base,arrivalUsed:q.arrivalId,footHead:{title:JSON.stringify(titleIdentity(car,identity)),parkingRevision:base.revision,position:q.position.slice(),seq:0,realMs:spot.serverNow,receiptId:a.request,epochId:q.epochId,epochAt:q.epochAt,topologyHash:q.topologyHash}};
  return '正式到站记录已经核验；从实际站厅出口开始停车步行'
 }
 if(a.op==='footStep'){
  const h=parkingFootHead(car,identity),direction={'north':[0,-1],'south':[0,1],'west':[-1,0],'east':[1,0],'hold':[0,0]}[a.direction];
  check(h&&spot?.parkingContext&&h.epochId===spot.parkingContext.epochId&&h.epochAt===spot.parkingContext.epochAt&&h.topologyHash===spot.parkingContext.topologyHash&&direction&&a.expectedSeq===h.seq&&!a.pickupId&&natural(spot?.serverNow)&&spot.serverNow>h.realMs,'实际停车步行位置或序号待核验');
  const elapsed=spot.serverNow-h.realMs,hold=a.direction==='hold';
  check(hold||elapsed>=100&&elapsed<=2000,'请先在原正式步行点停稳同步');
  const speed=footGait({formal:true,outside:true}).walking,d=hold?0:Math.floor(speed*elapsed/1000),to=[h.position[0]+direction[0]*d,h.position[1]+direction[1]*d];
  check(parkingFootSegment(world,h.position,to,prior?.status==='stopped'&&prior.kind==='roadside-stop'&&prior.key===null&&prior.lastPickupProof?.mapDeparture?.signedOrdinaryDriver===true),'停车步行前方没有可通行道路');
  const {pickup,...saved}=prior;
  car.vehicleParking={...saved,footHead:{...h,position:to,seq:h.seq+1,realMs:spot.serverNow,receiptId:a.request}};
  return '已保存真实停车步行位置'
 }
 if(a.op==='preparePickup'){
  check(!a.pickupId&&natural(spot?.serverNow),'服务器提车时钟尚未核验');
  const anchor=prior?.status==='driving'?verifiedParkingResume(car,identity,spot?.registeredMotion,world):actualAnchor(world,car);
  check(anchor&&dryHull(world,car,anchor)&&doorAt(world,car,anchor),'登记车辆当前位置尚未核验');
  const seated=a.resumeSeated===true;
  if(seated)check(spot.allowSeatedAnchor===true&&spot.footAuthority?.source==='server-owned-reviewed-map-foot'&&
    (!prior||prior.status==='parked'||prior.status==='stopped')&&spot.room==='street'&&!!spot.vehicle&&spot.style===style(car)&&
    natural(spot.seen)&&Math.max(0,spot.serverNow-spot.seen)<=5000&&same(point,anchor)&&!spot.registeredMotion,
    '原车辆尚未在本人原核实车位取得新的驾驶起点，未移动角色或车辆');
  // Prospective only: the old trip is not reconstructed. The signed original
  // foot is physically at this exact titled vehicle door. Fresh authenticated
  // seat presence must be at its actually stored anchor, not a remote hint.
  const proof=footAtDoor(world,car,id,identity,anchor,spot,seated);
  check(proof,'当前没有权威步行到门记录，仍可沿用原普通驾驶，正式位置暂不支持持久化');
  check(!sameProofRef(prior?.lastPickupProof,proofRef(proof)),'该权威到门收据已使用，请重新取得当前位置收据');
  if(prior?.pickup&&sameProof(prior.pickup.proof,proof)){
   check(prior.pickup.expiresAtReal>=spot.serverNow,'原提车许可已过期，请重新取得当前位置收据');
   return '已核验原提车许可'
  }
  const base=prior??{status:'parked',pose:anchor,at:s.now,revision:1};
  car.vehicleParking={...base,pickup:{id:crypto.randomUUID(),title:JSON.stringify(titleIdentity(car,identity)),revision:base.revision,pose:anchor,proof,expiresAtReal:spot.serverNow+10000}};
  return '已核验同一正式角色到车门；提车许可仅可使用一次'
 }
 check(spot?.room==='street'&&!!spot.vehicle&&spot.style===style(car)&&natural(spot.seen)&&dryHull(world,car,point)&&doorAt(world,car,point),'请从实际登记车门上车或在合法干地停车');
 const dims=models[style(car)];
 const vacant=()=>{
  for(const [otherId,other] of Object.entries(s.people)){
   const c=other.caravan,q=record(c),d=models[style(c)];if(otherId===id||!['parked','stopped'].includes(q?.status)||!d)continue;
   check(!footprintOverlap(point,dims,q.pose,d),'该车位已被其他登记车辆使用')
  }
  for(const other of peers??[]){const pointB=pose(other),dim=models[other.style];if(pointB&&dim)check(!footprintOverlap(point,dims,pointB,dim),'该车位有其他实际车辆，请勿上车或停放')}
 };
 if(a.op==='depart'){
  const permit=prior?.pickup;
  check(permit&&typeof a.pickupId==='string'&&a.pickupId===permit.id&&permit.title===JSON.stringify(titleIdentity(car,identity))&&permit.revision===prior.revision&&natural(spot?.serverNow)&&spot.serverNow<=permit.expiresAtReal,'请先取得实际车门的正式一次性提车许可');
  const anchor=prior.status==='driving'?verifiedParkingResume(car,identity,spot?.registeredMotion,world):actualAnchor(world,car);
  const proof=footAtDoor(world,car,id,identity,anchor,spot,true);
  check(anchor&&same(point,anchor)&&same(point,permit.pose)&&sameProof(proof,permit.proof),'车辆位置或原权威步行收据已变化，请重新核对车门');
  vacant();
  car.vehicleParking={status:'driving',pose:anchor,at:s.now,revision:prior.revision+1,lastPickupProof:proofRef(proof)};
  return '已消耗一次性许可，并从实际登记车辆位置出发'
 }
 check(!a.pickupId&&prior?.status==='driving'&&motion&&motion.seen===spot.seen&&same(point,motion.pose,1)&&natural(motion.stationarySince)&&motion.seen-motion.stationarySince>=250,'请在连续核验的位置实际停稳后，再保存停车');
 const parking=legalRegisteredPark(world,car,point);
 const incidental=!parking&&spot?.allowRoadsideExit===true;
 check(parking||incidental,'请停入标线车位或正式提车场，通过真实车门及固定障碍核验');
 vacant();
 // Prefer a real shoulder. If neither door has one, road classification
 // alone cannot invalidate an actually reachable, dry and unobstructed door.
 const clearDoor=(x,y)=>{
  if(!incidental)return true;
  const overlaps=(p,d)=>p&&d&&footprintOverlap({x,y,angle:0},[2,2],p,d);
  for(const [otherId,other] of Object.entries(s.people)){
   if(otherId===id)continue;
   const c=other.caravan,q=record(c);
   if(['parked','stopped'].includes(q?.status)&&overlaps(q.pose,models[style(c)]))return false;
  }
  return !(peers??[]).some(other=>overlaps(pose(other),models[other.style]));
 };
 const exit=doorAt(world,car,point,true,clearDoor)??(incidental?doorAt(world,car,point,'roadside',clearDoor):null);
 check(exit&&spot?.parkingContext&&parkingFootLegal(world,[Math.round(exit.x),Math.round(exit.y)],incidental)&&natural(spot.serverNow),'实际停车点没有可核的合法步行侧门');
 const revision=prior.revision+1;
 car.vehicleParking={status:incidental?'stopped':'parked',pose:point,kind:incidental?'roadside-stop':parking.kind,key:incidental?null:parking.key,at:s.now,revision,...(prior.lastPickupProof?{lastPickupProof:prior.lastPickupProof}:{}),footHead:{title:JSON.stringify(titleIdentity(car,identity)),parkingRevision:revision,position:[Math.round(exit.x),Math.round(exit.y)],seq:0,realMs:spot.serverNow,receiptId:a.request,epochId:spot.parkingContext.epochId,epochAt:spot.parkingContext.epochAt,topologyHash:spot.parkingContext.topologyHash}};
 return incidental?'已保存临停位置和真实车门。不占正式车位，不代表此处允许停车。':'已保存实际登记车辆停车位置；刷新后仍从原车位提车'
}

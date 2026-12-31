// Existing authenticated ordinary registered-car projection only. This is
// a vehicle view, never a street pose, new title, pickup, departure or fare.
import {activeDepotTitle} from './city2d-depot-title.js';
import {specialPermit} from './city2d-fleet.js';
const validPose=p=>!!p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
// Other transport, recovery and detention owners remain responsible for
// their own scenes. A raw presence or the old parked vehicle is not a drive.
export function ordinaryDrivePending(snapshot){
 const me=snapshot?.me,car=me?.caravan,water=car?.waterIncident;
 return car?.vehicleParking?.status==='driving'&&!specialPermit(car.model)&&
   !me.highwayJourney&&!me.ride&&!me.railJourney&&!me.metro2Journey&&!me.tram&&!me.busRide&&!me.coastRide&&
   !(me.flight?.until>snapshot.now)&&!me.incident&&!me.deceased&&me.lifeStatus!=='deceased'&&
   (!water||water.stage==='cleared'&&!water.recoveryDeparturePending);
}
export function verifiedOrdinaryDrive(snapshot,scope,mayDrive){
 if(!ordinaryDrivePending(snapshot)||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    snapshot.visualReturnScope!==scope)return null;
 const me=snapshot.me,car=me.caravan,park=car.vehicleParking,pose=me.verifiedVehicleResume;
 const title=activeDepotTitle(snapshot,mayDrive);
 if(!title?.plate||!Number.isSafeInteger(park.revision)||park.revision<1||!validPose(park.pose)||!validPose(pose)||
    typeof me.cid!=='string'||!me.cid||!Number.isSafeInteger(me.generation)||me.generation<1||
    snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation)return null;
 // The private original owner already bound vehicleInstanceId and motion
 // revision. Do not substitute the public departure/parking pose if its
 // verified current driving projection was absent or rejected.
 return {scope,cid:me.cid,generation:me.generation,title,revision:park.revision,
   pose:{x:pose.x,y:pose.y,angle:pose.angle}};
}
export function atOrdinaryDrive(q,p){
 if(!q||!validPose(p)||p.x!==q.pose.x||p.y!==q.pose.y)return false;
 // Equivalent floating-point angle normalization is not physical motion.
 const d=p.angle-q.pose.angle;return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=1e-9;
}
export function sameOrdinaryDrive(a,b){
 return !!a&&!!b&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation&&
   a.title.key===b.title.key&&a.revision===b.revision&&atOrdinaryDrive(a,b.pose);
}
// Load signed local geometry before mounting anything. While the owner is
// rechecked, the caller keeps ordinary street/drive input locked. The one
// original same-position heartbeat must precede any changed drive sample.
export async function recoverOrdinaryDrive(expected,{current,geometry,mount,anchor,read,live}){
 if(!expected||!live()||!sameOrdinaryDrive(expected,current()))return false;
 if(!await geometry(expected)||!live()||!sameOrdinaryDrive(expected,current()))return false;
 if(!mount(expected)||!live())return false;
 if(!await anchor(expected)||!live())return false;
 const observed=await read();
 return live()&&sameOrdinaryDrive(expected,observed)&&sameOrdinaryDrive(expected,current());
}

// The public owner view intentionally redacts the private pickup proof.
// Do not reconstruct it. A lost departure response may instead recover
// only the actually existing next-revision registered drive, at the same
// verified anchor, with the original visible own title and consumed permit.
export function registeredDepartureClaim(snapshot,scope,key,pickupId,mayDrive){
 const me=snapshot?.me,park=me?.caravan?.vehicleParking,title=activeDepotTitle(snapshot,mayDrive);
 if(snapshot?.visualReturnScope!==scope||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    !title?.plate||title.key!==key||typeof me.cid!=='string'||!me.cid||
    !Number.isSafeInteger(me.generation)||me.generation<1||
    snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation||
    typeof pickupId!=='string'||!pickupId||park?.pickup?.id!==pickupId||
    !Number.isSafeInteger(park.revision)||park.revision<1||!['parked','stopped','driving'].includes(park.status)||!validPose(park.pose))return null;
 return {scope,cid:me.cid,generation:me.generation,key,pickupId,
  revision:park.revision,priorStatus:park.status,pose:{...park.pose}};
}
export function verifiedRegisteredDeparture(snapshot,claim,localPose,mayDrive){
 if(!claim)return null;
 const q=verifiedOrdinaryDrive(snapshot,claim.scope,mayDrive),park=snapshot?.me?.caravan?.vehicleParking;
 return q&&q.cid===claim.cid&&q.generation===claim.generation&&q.title.key===claim.key&&
  q.revision===claim.revision+1&&!park?.pickup&&atOrdinaryDrive(claim,park.pose)&&
  atOrdinaryDrive(claim,q.pose)&&atOrdinaryDrive(claim,localPose)?q:null;
}


// A definite original business refusal is not an ordinary legacy driving
// allowance. Unknown errors still require existing read-only confirmation.
export const knownRegisteredDepartureRefusal=message=>typeof message==='string'&&!message.includes('操作结果未确认')&&[
 '请先取得实际车门的正式一次性提车许可','车辆位置或原权威步行收据已变化','请从实际登记车门上车或在合法干地停车',
 '当前登记车或驾驶资格已变更','该车位已被其他登记车辆使用','该车位有其他实际车辆'
].some(reason=>message.includes(reason));

export function verifiedUnstartedRegisteredDeparture(snapshot,claim,localPose,mayDrive){
 const me=snapshot?.me,car=me?.caravan,park=car?.vehicleParking,title=activeDepotTitle(snapshot,mayDrive);
 if(!claim||!['parked','stopped'].includes(claim.priorStatus)||snapshot?.visualReturnScope!==claim.scope||
    me?.cid!==claim.cid||me?.generation!==claim.generation||
    snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation||
    !title?.plate||title.key!==claim.key||park?.status!==claim.priorStatus||park.revision!==claim.revision||
    park.pickup?.id!==claim.pickupId||me.verifiedVehicleResume||me.highwayJourney||me.ride||me.railJourney||
    me.metro2Journey||me.tram||me.busRide||me.coastRide||me.incident||me.deceased||
    me.lifeStatus==='deceased'||me.flight?.until>snapshot.now||car.waterIncident||
    !atOrdinaryDrive(claim,park.pose)||!atOrdinaryDrive(claim,localPose))return null;
 return {scope:claim.scope,cid:claim.cid,generation:claim.generation,title,revision:claim.revision,pose:park.pose};
}

// Private same-device *view* checkpoint for an already running legacy native
// drive without a signed departure. Never send its coordinates as a formal
// actor pose, parking command, car receipt, money/traffic/occupation write.
export function unsignedCabinIdentity(snapshot,scope,mayDrive,pin,ground){
 const me=snapshot?.me,car=me?.caravan,title=activeDepotTitle(snapshot,mayDrive),d=pin?.manifestDigest;
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||snapshot?.visualReturnScope!==scope||
    !title?.plate||specialPermit(car.model)||typeof me.cid!=='string'||!me.cid||!Number.isSafeInteger(me.generation)||me.generation<1||
    snapshot.life?.generation!=null&&snapshot.life.generation!==me.generation||
    me.ride||me.highwayJourney||me.railJourney||me.metro2Journey||me.tram||me.busRide||me.coastRide||me.incident||me.deceased||
    me.lifeStatus==='deceased'||me.flight?.until>snapshot.now||car.waterIncident||me.verifiedVehicleResume||
    car.vehicleParking!=null||ground?.scene!=='street'||!Number.isSafeInteger(ground.seq)||ground.seq<1||
    !/^[a-f0-9]{64}$/.test(d)||ground.pin?.manifestDigest!==d||!Array.isArray(ground.point)||ground.point.length!==2||!ground.point.every(Number.isFinite))return null;
 return {scope,title,cid:me.cid,generation:me.generation,stamp:JSON.stringify([me.cid,me.generation,title.key,d,ground.seq,...ground.point])};
}
const cabinPoint=p=>p&&[p.x,p.y,p.angle].every(Number.isFinite);
export function unsignedCabinJournal(storage,writer){
 if(typeof writer!=='string'||!/^[a-zA-Z0-9-]{12,80}$/.test(writer))throw Error('Invalid local writer');
 const key=b=>'xile.unsigned-drive.view.v1:'+b.scope;
 let owner=null,last=null,revision=0;
 function read(b){try{if(!b)return null;const s=storage(),k=key(b),w=s.getItem(k);if(!w||!/^[a-zA-Z0-9-]{12,80}$/.test(w))return null;
  const v=JSON.parse(s.getItem(k+':'+w));return v?.v===1&&v.stamp===b.stamp&&v.writer===w&&Number.isSafeInteger(v.seq)&&v.seq>0&&cabinPoint(v.pose)?{pose:{...v.pose},writer:w,seq:v.seq}:null}catch{return null}}
 function acquire(b,p,expected=null){try{if(!b||!cabinPoint(p))return false;const s=storage(),k=key(b),current=read(b);
  if(expected&&(current?.writer!==expected.writer||current?.seq!==expected.seq))return false;
  const old=s.getItem(k);revision=(current?.seq??0)+1;owner={scope:b.scope,stamp:b.stamp};const rec={v:1,stamp:b.stamp,writer,seq:revision,pose:{x:p.x,y:p.y,angle:p.angle}};
  s.setItem(k+':'+writer,JSON.stringify(rec));s.setItem(k,writer);last=rec.pose;if(old&&old!==writer&&/^[a-zA-Z0-9-]{12,80}$/.test(old))s.removeItem(k+':'+old);return true
 }catch{return false}}
 function save(b,p){try{if(!b||!cabinPoint(p)||owner?.scope!==b.scope||owner.stamp!==b.stamp)return false;const s=storage(),k=key(b);
  if(s.getItem(k)!==writer)return false;if(last&&last.x===p.x&&last.y===p.y&&last.angle===p.angle)return true;
  last={x:p.x,y:p.y,angle:p.angle};s.setItem(k+':'+writer,JSON.stringify({v:1,stamp:b.stamp,writer,seq:++revision,pose:last}));return true
 }catch{return false}}
 function retire(){try{if(owner){const s=storage(),k=key(owner);s.removeItem(k+':'+writer)}}catch{}owner=last=null}
 return Object.freeze({read,acquire,save,retire,owns:b=>!!b&&owner?.scope===b.scope&&owner.stamp===b.stamp});
}

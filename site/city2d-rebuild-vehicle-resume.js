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

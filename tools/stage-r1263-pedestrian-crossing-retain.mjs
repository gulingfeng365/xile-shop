// Source-only exact R1263 pedestrian crossing wait classification. No gameplay execution.
// Neither physical sweep, walkability predicate, priority, route selection nor manual stop is changed.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalGuideSHA='c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037';
export const originalCitySHA='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72';
export const originalEntrySHA='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d';
export const originalTrafficSHA='c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380';
export const oldWait=`  function wait(path,x,y,now,tell){
    if(route!==path||!path?.length)return false;
    if(!held||held.x!==x||held.y!==y){
      held={x,y,since:now};
      tell('等车辆通过后继续步行。');
    }
    return now-held.since<30000;
  }`;
export const newWait=`  function wait(path,x,y,now,tell,kind='bounded'){
    if(route!==path||!path?.length)return false;
    // Unclassified callers keep the original finite wait.
    const mode=kind==='dynamic'?'dynamic':'bounded';
    if(!held||held.x!==x||held.y!==y||now<held.last){
      held={x,y,last:now,mode,boundedMs:0,dynamicMs:0,longNotice:false,boundedNotice:false};
      tell('等车辆通过后继续步行。');
    }else{
      // Charge only the preceding classified hold, not an unrelated kind.
      held[held.mode+'Ms']+=now-held.last;
      held.last=now;
      held.mode=mode;
    }
    if(mode==='dynamic'){
      if(!held.longNotice&&held.dynamicMs>=30000){
        held.longNotice=true;
        tell('车流尚未通过，已保留步行路线；车辆通过后自动继续。也可手动取消。');
      }
      return true;
    }
    if(held.longNotice&&!held.boundedNotice){
      held.boundedNotice=true;
      tell('前方仍有障碍，正在尝试原路线；也可手动取消或重新导航。');
    }
    return held.boundedMs<30000;
  }
  function progress(path){if(route===path)held=null}`;
export const trafficWaitHelper=`// Classify only the existing physical sweep; never admit a new movement.
// The immutable R1263 localRoadBody explicitly marks car/bus parking;
// tramGroundBody is the verified surface tram footprint without parking fields.
function crossingTrafficWaitKind(bodies,x,y,u,v,blocked,canWalk){
 const contacts=bodies.filter(body=>body&&blocked([body],x,y,u,v));
 const dynamic=body=>body.level==='surface'&&[body.x,body.y,body.c,body.s,body.halfLength,body.halfWidth].every(Number.isFinite)&&body.halfLength>0&&body.halfWidth>0&&(
  ((body.kind==='car'||body.kind==='bus')&&body.parked===false&&body.selfParked===false)||
  (body.kind==='tram'&&(body.parked===undefined||body.parked===false)&&(body.selfParked===undefined||body.selfParked===false))
 );
 if(!contacts.length||contacts.some(body=>!dynamic(body)))return 'bounded';
 // A coincident true static obstruction is not an extended traffic wait.
 // These are the exact same two-unit samples used by steerPlannedFoot.
 const a=u-x,b=v-y,n=Math.max(1,Math.ceil(Math.hypot(a,b)/2));
 for(let i=1;i<=n;i++)if(!canWalk(x+a*i/n,y+b*i/n))return 'bounded';
 return 'dynamic';
}
`;
export const oldCaller=`       const waiting=guided&&(yielding||pedestrianVehicleBlocked(roadBodies,x,y,u,v));
       if(waiting&&rebuilt.crossing.wait(path,x,y,performance.now(),tellCrossingWait)){`;
export const newCaller=`       const waiting=guided&&(yielding||pedestrianVehicleBlocked(roadBodies,x,y,u,v));
       // Existing zebra anticipation and detour yielding keep their bounded
       // behavior. Extend only a verified nonparked road-traffic sweep.
       const waitKind=waiting&&!yielding&&!detour?
        crossingTrafficWaitKind(roadBodies,x,y,u,v,pedestrianVehicleBlocked,walkable):'bounded';
       if(waiting&&rebuilt.crossing.wait(path,x,y,performance.now(),tellCrossingWait,waitKind)){`;
export const oldProgress=`      // This stride moved; only retire the notice owned by this same route.`;
export const newProgress=`      // A physical stride actually moved; retire this route's hold timers.
      if(guided)rebuilt.crossing.progress?.(path);
      // This stride moved; only retire the notice owned by this same route.`;
const oldReturn='  return {follow,wait,priority};',newReturn='  return {follow,wait,priority,progress};';
const oldFoot='function steerPlannedFoot(a,b){',newFoot=trafficWaitHelper+oldFoot;
const replaceOnce=(s,a,b)=>{if(typeof s!=='string'||s.split(a).length!==2)throw Error('unique exact crossing span');return s.replace(a,b)};
export function stageR1263CrossingRetain(guide,city){
 if(sha(guide)!==originalGuideSHA||sha(city)!==originalCitySHA)throw Error('exact immutable R1263 guide and city required');
 const candidateGuide=replaceOnce(replaceOnce(guide,oldWait,newWait),oldReturn,newReturn);
 const candidateCity=replaceOnce(replaceOnce(replaceOnce(city,oldFoot,newFoot),oldCaller,newCaller),oldProgress,newProgress);
 if(replaceOnce(replaceOnce(candidateGuide,newReturn,oldReturn),newWait,oldWait)!==guide||
    replaceOnce(replaceOnce(replaceOnce(candidateCity,newProgress,oldProgress),newCaller,oldCaller),newFoot,oldFoot)!==city)
  throw Error('exact paired inverse failed');
 return {guide:candidateGuide,city:candidateCity,sourceOnly:true,mayDeploy:false,officialAcceptance:false,
  originalGuideSHA:sha(guide),candidateGuideSHA:sha(candidateGuide),originalGuideBytes:Buffer.byteLength(guide),candidateGuideBytes:Buffer.byteLength(candidateGuide),
  originalCitySHA:sha(city),candidateCitySHA:sha(candidateCity),originalCityBytes:Buffer.byteLength(city),candidateCityBytes:Buffer.byteLength(candidateCity),inverseExact:true};
}

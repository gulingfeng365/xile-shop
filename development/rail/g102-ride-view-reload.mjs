import {railMotionProtocol,railwayPassage,transitCabinLocation} from '../../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../../site/city2d-g102-cabin.js';

const key='xile.world63.g102-view.v1';
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const token=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const yawOK=v=>[0,90,180,270].includes(v);
const validView=v=>typeof v?.inside==='boolean'&&yawOK(v.yaw);

function identity({live,scope,world,leg,motion,room}={}){
 const me=live?.me,ride=me?.railJourney;
 if(live?.readOnly!==true||live.paused!==false||live.trafficClock?.paused!==false||
    live.trafficClock?.protocol!==railMotionProtocol||!hash(scope)||!hash(world)||
    live.visualReturnScope!==scope||live.worldScope!==world||
    !isG102CabinLeg(leg)||room!==transitCabinLocation('高铁','G102',leg.from,leg.to)+':1'||
    !token(me?.cid)||ride?.cid!==me.cid||ride.worldScope!==world||
    !Number.isSafeInteger(me.generation)||me.generation<1||
    !token(ride.id)||ride.from!==leg.from||ride.to!==leg.to||
    !railwayPassage(ride,leg.line,me.generation)||!Number.isFinite(motion)||
    !Number.isSafeInteger(live.trafficClock.motionMs)||motion<live.trafficClock.motionMs||
    motion<ride.departMotion||motion>=ride.arriveMotion||!Array.isArray(me.railHistory)||
    me.railHistory.some(a=>a?.id===ride.id&&a.generation===ride.generation&&a.line===ride.line&&a.to===ride.to))return null;
 return [scope,world,me.cid,me.generation,ride.id,room,ride.departMotion,ride.arriveMotion];
}

export function g102RideViewReload({storage,context}){
 const bound=leg=>identity({...context?.(),leg});
 return {
  // Called only from an explicit camera command after the native ride has
  // already been visually attached. A window/seat/point is never stored.
  remember({leg,inside,yaw,windowSide}){
   if(windowSide!==0||!validView({inside,yaw}))return false;
   try{
    const id=bound(leg);
    if(!id)return false;
    storage().setItem(key,JSON.stringify({v:1,id,inside,yaw}));return true
   }catch{return false}
  },
  // The caller supplies the existing on-resume renderer. This adapter does
  // not call the trip reinstater, set coordinates, or write seat state.
  restore({leg,navigationType,pathname,resumed,windowSide,paint}){
   if(navigationType!=='reload'||pathname!=='/open-world'||resumed!==true||
      windowSide!==0||typeof paint!=='function')return false;
   let inside,yaw;
   try{
    const id=bound(leg),raw=id&&storage().getItem(key);
    if(typeof raw!=='string'||raw.length>1536)return false;
    const record=JSON.parse(raw);
    if(record?.v!==1||!validView(record)||!Array.isArray(record.id)||record.id.length!==id.length||
       !id.every((key,i)=>key===record.id[i]))return false;
    ({inside,yaw}=record);
   }catch{return false}
   paint({inside,yaw});return true
  }
 };
}

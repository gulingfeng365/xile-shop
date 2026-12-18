import {railMotionProtocol,railwayPassage} from '../../site/city2d-rail-resume.js';

// Preview-only entry adapter. Storage is a lens preference, never proof of a ride.
const key='xile.world63.g101-view.v1';
const endpoints=['喜乐西站','云埠东站'];
const token=(v,max=128)=>typeof v==='string'&&v.length>0&&v.length<=max&&v===v.trim();
const scopeToken=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);

function activeIdentity({snapshot,scope,leg,motion}={}){
 const {line,from,to}=leg??{};
 const me=snapshot?.me, ride=me?.railJourney;
 if(snapshot?.readOnly!==true||snapshot?.paused!==false||snapshot.trafficClock?.paused!==false||
    snapshot.trafficClock?.protocol!==railMotionProtocol||
    !scopeToken(scope)||snapshot.visualReturnScope!==scope||
    line?.mode!=='高铁'||line.name!=='G101'||!endpoints.includes(from)||!endpoints.includes(to)||from===to||
    !token(me?.cid)||ride?.cid!==me.cid||ride?.worldScope!==scope||!Number.isSafeInteger(me.generation)||me.generation<0||
    ride?.from!==from||ride?.to!==to||!token(ride?.id)||
    !railwayPassage(ride,line,me.generation)||
    (Array.isArray(me.railHistory)&&me.railHistory.some(r=>r?.id===ride.id&&r.generation===ride.generation&&
     r.line===ride.line&&r.from===from&&r.to===to))||
    !Number.isFinite(motion)||motion<ride.departMotion||motion>=ride.arriveMotion)return null;
 return [scope,me.cid,me.generation,ride.id,from,to,ride.departMotion,ride.arriveMotion];
}

export function g101RideViewPreference({storage,liveContext}){
 function active(leg){
  const c=liveContext?.();
  return c&&activeIdentity({...c,leg});
 }
 return {
  // Invoke only for a user's actual inside/outside camera command.
  remember(leg,inside){
   if(typeof inside!=='boolean')return false;
   try{
    const identity=active(leg);
    if(!identity)return false;
    storage().setItem(key,JSON.stringify({v:1,identity,inside}));
    return true
   }catch{return false}
  },
  // Invoke after the existing authenticated passenger/camera initialization,
  // only on a real reload that reattached the already-authorized leg.
  apply(leg,{resumed=false,reloaded=false,setInside}={}){
   if(resumed!==true||reloaded!==true||typeof setInside!=='function')return false;
   let inside;
   try{
    const identity=active(leg);
    if(!identity)return false;
    const raw=storage().getItem(key);
    const p=typeof raw==='string'&&raw.length<=1536?JSON.parse(raw):null;
    if(p?.v!==1||typeof p.inside!=='boolean'||!Array.isArray(p.identity)||
       p.identity.length!==identity.length||!identity.every((part,i)=>part===p.identity[i]))return false;
    inside=p.inside
   }catch{return false}
   setInside(inside);
   return true
  }
 };
}

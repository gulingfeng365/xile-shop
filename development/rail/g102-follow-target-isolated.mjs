import {railMotionProtocol,railwayPassage} from '../../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../../site/city2d-g102-cabin.js';
import {consist} from '../../site/city2d-terminal.js';

const key='xile.world63.g102-follow-target.v1';
const hex64=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const identity=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim();
const target=k=>Number.isSafeInteger(k)&&k>=0&&k<consist.cars;
export function isolatedG102FollowTarget({storage,authority,navigationType}){
 const current=({leg,me,motion})=>{
  const f=authority(),p=f?.me,j=me?.railJourney,r=p?.railJourney,clock=f?.trafficClock;
  if(!isG102CabinLeg(leg)||f?.readOnly!==true||f.paused!==false||clock?.protocol!==railMotionProtocol||
     clock.paused!==false||!Number.isSafeInteger(clock.motionMs)||!Number.isFinite(motion)||motion<clock.motionMs||
     !hex64(f.visualReturnScope)||!hex64(f.worldScope)||!identity(p?.cid)||p.cid!==me?.cid||
     !identity(j?.id)||r?.id!==j.id||p.generation!==me.generation||p.generation<1||
     r.cid!==p.cid||j.cid!==p.cid||r.worldScope!==f.worldScope||j.worldScope!==f.worldScope||
     !railwayPassage(j,leg.line,p.generation)||!railwayPassage(r,leg.line,p.generation)||
     [j,r].some(s=>s.from!==leg.from||s.to!==leg.to||s.departMotion!==j.departMotion||s.arriveMotion!==j.arriveMotion)||
     motion<j.departMotion||motion>=j.arriveMotion||!Array.isArray(p.railHistory)||
     p.railHistory.some(h=>h?.id===r.id&&h?.generation===r.generation&&h.to===r.to))return null;
  return [f.visualReturnScope,f.worldScope,p.cid,p.generation,r.id,r.from,r.to,r.departMotion,r.arriveMotion];
 };
 return {scope:'isolated-g102-follow-v1',
  remember(frame,index){
   if(!target(index))return false;
   try{
    const id=current(frame);if(!id)return false;
    storage().setItem(key,JSON.stringify({id,index}));return true
   }catch{return false}
  },
  restore(frame){
   try{
    if(navigationType()!=='reload')return null;
    const id=current(frame);if(!id)return null;
    const value=storage().getItem(key);
    if(typeof value!=='string'||value.length>1500)return null;
    const r=JSON.parse(value);
    return target(r?.index)&&Array.isArray(r.id)&&r.id.length===id.length&&id.every((v,i)=>v===r.id[i])?r.index:null
   }catch{return null}
  }
 };
}

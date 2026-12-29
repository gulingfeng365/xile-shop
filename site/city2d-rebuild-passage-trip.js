// Same clock and ground handoff as rail, with its own walking receipt.
// No seats, fare, invented service or client-provided start time.
import {requirePin,expectRevision,routeMetres} from './city2d-map-contract.js';
import {readPublicClock} from './city2d-world-calendar.js';
import {railMotionProtocol} from './city2d-rail-resume.js';
import {compilePassage,walkingMps,liftMps,doorMs} from './city2d-rebuild-passage.js';
import {drawPassageView} from './city2d-rebuild-metro-view.js';

const freeze=Object.freeze;
const schema='xl-pedestrian-visit-v1';
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const equal=(a,b)=>!!a&&Object.keys(a).length===Object.keys(b).length&&
  Object.keys(b).every(k=>Object.hasOwn(a,k)&&a[k]===b[k]);

function position({path,depthM,durationMs},time){
  const lift=depthM/liftMps*1000;
  let done=0;
  const [a,b,c,d]=path;
  const stages=[
    [a,b,0,0,'approach'],[b,b,0,0,'open',doorMs/2],[b,b,0,depthM,'down',lift],
    [b,b,depthM,depthM,'open',doorMs/2],[b,c,depthM,depthM,'walk'],
    [c,c,depthM,depthM,'open',doorMs/2],[c,c,depthM,0,'up',lift],
    [c,c,0,0,'open',doorMs/2],[c,d,0,0,'leave']
  ];
  const remainingMs=Math.max(0,durationMs-time);
  for(const [a,b,start,end,status,wait] of stages){
    const length=routeMetres([a,b])+Math.abs(start-end);
    const span=wait??1000*length/walkingMps;
    if(time<span){
      const t=time/span;
      const point=freeze(a.map((v,i)=>v+(b[i]-v)*t));
      return {point,depthM:start+(end-start)*t,status,travelledM:done+length*t,remainingMs};
    }
    time-=span;done+=length;
  }
  return {point:freeze([...d]),depthM:0,status:'leave',travelledM:done,remainingMs};
}

export function createPassageVisit({passage,pin,currentPin=()=>pin,clock,
  stationId,exitId,point,saved,avatar,shirt}){
  const fixed=freeze({...requirePin(pin)});
  expectRevision(currentPin(),fixed);
  const p=compilePassage(passage);
  const tick=()=>{
    const t=readPublicClock(clock());
    if(t?.epoch!==railMotionProtocol)throw Error('unknown passage clock');
    return t;
  };
  const initial=tick();
  const from=saved?.stationId??stationId,index=p.ends.findIndex(e=>e.id===from);
  if(index<0)return null;
  const entrance=p.ends[index],exit=p.ends[1-index],to=exit.id;
  if(!saved&&(initial.paused||exitId!==from||!validPoint(point)||
    Math.hypot(...point.map((n,i)=>n-entrance.point[i]))>16))return null;
  const startMs=saved?saved.proof?.startMs:initial.phase,readyMs=startMs+p.durationMs;
  if(!Number.isSafeInteger(startMs)||startMs<0||startMs>initial.phase||!Number.isSafeInteger(readyMs))return null;
  const proof=freeze({kind:'passage',revision:fixed.revision,manifestDigest:fixed.manifestDigest,
    lineId:p.id,from,to,startMs,readyMs});
  const receipt=freeze({schema,stage:'passage',lineId:p.id,stationId:from,toId:to,proof});
  if(saved&&(!equal(saved.proof,proof)||!equal(saved,{...receipt,proof:saved.proof})))return null;
  const path=index?p.path.toReversed():p.path;
  let current,previous=initial;
  function step(){
    try{
      expectRevision(currentPin(),fixed);
      const t=tick();
      if(t.revision<previous.revision||t.phase<previous.phase)throw Error('stale passage time');
      previous=t;
      if(t.phase>=readyMs){
        current=freeze({stage:'outside',status:'outside',lineId:p.id,stationId:to,exitId:to,fromId:from,startMs,
          depthM:0,point:freeze([...exit.point]),proof:null,trip:null,blocked:null});
      }else{
        current=freeze({stage:'passage',lineId:p.id,stationId:from,toId:to,exitId:to,proof,trip:null,
          ...position({...p,path},t.phase-startMs),blocked:t.paused?'paused':null});
      }
    }catch{
      current=freeze({...current,blocked:'passage-unavailable'});
    }
    return current;
  }
  step();
  return freeze({step,pose:()=>current,save:()=>current.stage==='outside'?null:receipt,
    actions:()=>[],act:()=>false,draw:(ctx,view)=>{
      if(current.stage==='passage')drawPassageView(ctx,{avatar,shirt,...view,passage:p,entrance,exit,pose:current});
    }});
}

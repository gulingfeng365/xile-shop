// Isolated service-side prototype, not mounted in any Worker.
// All authority, time, route geometry and edge observations are supplied by
// the hosting service. None may be taken from browser timing or coordinates.
const at=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const samePoint=(a,b)=>at(a)&&at(b)&&a.x===b.x&&a.y===b.y;
const id=s=>typeof s==='string'&&s.length>0;
const sameActor=(a,b)=>a&&b&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation;
const nativeActor=a=>id(a?.scope)&&id(a?.cid)&&Number.isSafeInteger(a.generation)&&a.generation>=1;
const maxGap=160,maxStep=40;

export function createBackgroundStreetWalk({readActor,clock,planRoute,observeEdge,ordinaryPace=36}){
 if(!Number.isFinite(ordinaryPace)||ordinaryPace<=0)throw Error('invalid ordinary walking pace');
 let run=null;
 const time=()=>{const t=clock();return Number.isSafeInteger(t)&&t>=0?t:null};
 function start(goalId){
  const actor=readActor(),stamp=time();
  if(run&&!['arrived','cancelled','rejected'].includes(run.state)||!id(goalId)||stamp===null||
     !nativeActor(actor)||actor.canWalk!==true||!at(actor.position))return false;
  const route=planRoute({actor,from:{...actor.position},goalId});
  if(route?.goalId!==goalId||!at(route.destination)||!Array.isArray(route.points)||
     route.points.length<2||route.points.length>512||route.points.some(p=>!at(p))||
     !samePoint(actor.position,route.points[0])||!samePoint(route.destination,route.points.at(-1)))return false;
  const points=route.points.map(p=>({x:p.x,y:p.y}));
  run={goalId,points,position:{...points[0]},index:1,stamp,seq:0,state:'walking',
   actor:{scope:actor.scope,cid:actor.cid,generation:actor.generation}};
  return true
 }
 function view(){
  if(!run||!sameActor(run.actor,readActor()))return null;
  return {goalId:run.goalId,position:{...run.position},seq:run.seq,state:run.state};
 }
 function cancel(){
  if(!run||!sameActor(run.actor,readActor())||run.state==='arrived'||run.state==='rejected')return false;
  run.state='cancelled';return true
 }
 function advance(){
  if(!run||['arrived','cancelled','rejected'].includes(run.state))return view();
  const stamp=time(),actor=readActor();
  if(actor&&!sameActor(run.actor,actor)){run.state='rejected';return null}
  if(stamp===null){run.stamp=null;run.state='unobserved';return view()}
  if(run.stamp===null){run.stamp=stamp;return view()}
  if(stamp<=run.stamp)return view();
  const fromTime=run.stamp;run.stamp=stamp;
  // A stalled worker cannot prove what happened in the missing time.
  // Reject that interval rather than paying it as a future travel budget.
  if(stamp-fromTime>maxGap||!actor||actor.canWalk!==true){run.state='unobserved';return view()}
  for(let t=fromTime;t<stamp;){
   const nextTime=Math.min(t+maxStep,stamp);let offset=t;
   while(offset<nextTime&&run.index<run.points.length){
    const p=run.position,target=run.points[run.index],dx=target.x-p.x,dy=target.y-p.y;
    const remaining=Math.hypot(dx,dy);
    if(remaining===0){run.index++;continue}
    const maxDistance=(nextTime-offset)*ordinaryPace/1000;
    const reaches=remaining<=maxDistance;
    const q=reaches?{...target}:{x:p.x+dx*maxDistance/remaining,y:p.y+dy*maxDistance/remaining};
    const reachedAt=reaches?Math.min(nextTime,offset+1000*remaining/ordinaryPace):nextTime;
    const observation=observeEdge({actor:run.actor,from:{...p},to:{...q},fromMs:offset,toMs:reachedAt});
    if(observation!=='clear'){
     run.state=observation==='blocked'?'blocked':'unobserved';
     return view()
    }
    run.position=q;run.seq++;
    run.state='walking';offset=reachedAt;
    if(reaches)run.index++;
   }
   if(run.index===run.points.length){run.state='arrived';return view()}
   t=nextTime
  }
  return view()
 }
 return {start,advance,view,cancel};
}

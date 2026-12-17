// This controller may request ordinary walking, but cannot move a character,
// buy a fare, enter a station, or start a ride. The caller owns those actions.
export function journeyGuide({routeLimit=2800,atPlatform,canWalk,canDepart=canWalk,currentPosition,continueWalk=null,segmentEnded=()=>false,
 startWalk,walkActive,stopWalk,setMarker,clearMarker,publish}){
 let job=null;
 function view(state){
  if(job.state===state)return;
  job.state=state;
  publish({state,station:job.station.name,mode:job.mode});
 }
 function dropWalk(){
  if(job?.walk!==null&&job?.walk!==undefined){stopWalk(job.walk);job.walk=null}
 }
 function cancel(){
  if(!job)return false;
  dropWalk();clearMarker(job.marker);job=null;publish(null);return true
 }
 function reached(){
  dropWalk();clearMarker(job.marker);view('arrived');
  // The planner may explicitly authorize a single existing free ride. The
  // caller's guarded callback, not this controller, decides if it can start.
  const action=job.onArrival;job.onArrival=null;
  if(action&&canWalk()&&canDepart()&&atPlatform(job.station,job.mode))action()
 }
 function start(station,mode,point,{onArrival}={}){
  if(!station?.name||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
  cancel();
  const marker={x:point.x,y:point.y,name:station.name,station,mode,transit:true};
  job={station,mode,marker,walk:null,state:null,
    checkpoint:point.checkpoint,onArrival:typeof onArrival==='function'?onArrival:null};
  if(atPlatform(station,mode)){reached();return true}
  setMarker(marker);
  if(!canWalk()){job.onArrival=null;view('directions');return true}
  const [x,y]=currentPosition();
  if(!continueWalk&&Math.hypot(x-point.x,y-point.y)>routeLimit){view('directions');return true}
  job.walk=startWalk(point)??null;
  view(job.walk===null?'blocked':'walking');
  return true
 }
 function tick({manual=false}={}){
  if(!job)return;
  if(manual&&job.state==='walking'){dropWalk();job.onArrival=null;view('directions')}
  if(atPlatform(job.station,job.mode)){reached();return}
  if(job.state==='arrived'){cancel();return}
  if(job.state!=='walking')return;
  if(!canWalk()){dropWalk();job.onArrival=null;view('directions');return}
  if(!walkActive(job.walk)){
   const mayContinue=continueWalk&&segmentEnded(job.walk);
   dropWalk();const [x,y]=currentPosition();
   const remaining=Math.hypot(x-job.marker.x,y-job.marker.y);
   // Do not restart after the user stopped the plan or a frame was blocked.
   // A completed near-terminal leg waits at the real entrance.
   if(mayContinue&&remaining>(job.checkpoint?32:18)){
    job.walk=continueWalk(job.marker)??null;
    if(job.walk!==null)return;
   }
   const entrance=job.checkpoint&&Math.hypot(x-job.marker.x,y-job.marker.y)<=32;
   if(!entrance)job.onArrival=null;
   view(entrance?'entrance':'blocked')
  }
 }
 return {start,tick,cancel}
}

// Long travel never reserves/eagerly expands 63 cities. Plan one bounded
// segment from the actor's real current location, continuing only on foot.
export function nextFootSegment({from,target,plan,maxSpan=1350}){
 const [x,y]=from,dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy);
 if(!Number.isFinite(d)||d<1)return null;
 const direction=Math.atan2(dy,dx);
 let choices=d<=maxSpan?[target]:[];
 const span=Math.min(maxSpan,Math.max(0,d-24));
 if(span>80){
  choices=choices.concat([0,.33,-.33,.73,-.73].map(a=>({
   x:x+span*Math.cos(direction+a),y:y+span*Math.sin(direction+a)
  })));
 }
 for(const {x:u,y:v} of choices){
  const path=plan(u,v);
  const end=path?.at(-1);
  if(!end||path.length<2||d-Math.hypot(end[0]-target.x,end[1]-target.y)<Math.min(16,d*.55))continue;
  return path
 }
 return null
}

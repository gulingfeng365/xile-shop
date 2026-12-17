// This controller may request ordinary walking, but cannot move a character,
// buy a fare, enter a station, or start a ride. The caller owns those actions.
export function journeyGuide({routeLimit=2800,atPlatform,canWalk,canDepart=canWalk,currentPosition,continueWalk=null,segmentEnded=()=>false,
 startWalk,walkActive,stopWalk,setMarker,clearMarker,publish,retryWhen=()=>false,now=()=>performance.now()}){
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
 // Recover only an explicitly opted-in personal walking route, never a
 // transport boarding callback. A new path is planned from the real feet.
 function waitForRoad(){
  if(!job?.retryObstructions||job.retries>=4)return false;
  dropWalk();job.onArrival=null;
  job.retryAt=now()+250;
  view('waiting');return true
 }
 function obstruct(token){
  return !!(job&&job.state==='walking'&&token===job.walk&&waitForRoad());
 }
 function start(station,mode,point,{onArrival,retryObstructions=false}={}){
  if(!station?.name||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
  cancel();
  const marker={x:point.x,y:point.y,name:station.name,station,mode,transit:true};
  job={station,mode,marker,walk:null,state:null,
    checkpoint:point.checkpoint,retryObstructions:mode==='步行'&&retryObstructions===true,retries:0,retryAt:0,onArrival:typeof onArrival==='function'?onArrival:null};
  if(atPlatform(station,mode)){reached();return true}
  setMarker(marker);
  if(!canWalk()){job.onArrival=null;view('directions');return true}
  const [x,y]=currentPosition();
  if(!continueWalk&&Math.hypot(x-point.x,y-point.y)>routeLimit){view('directions');return true}
  job.walk=startWalk(point)??null;
  if(job.walk!==null)view('walking');
  else if(!job.retryObstructions||!retryWhen(point)||!waitForRoad())view('blocked');
  return true
 }
 function tick({manual=false}={}){
  if(!job)return;
  if(manual&&['walking','waiting','blocked'].includes(job.state)){dropWalk();job.onArrival=null;view('directions');return}
  if(atPlatform(job.station,job.mode)){reached();return}
  if(job.state==='arrived'){cancel();return}
  if(job.state==='waiting'){
   if(!canWalk()){view('directions');return}
   if(now()<job.retryAt)return;
   job.retries++;
   job.walk=continueWalk?.(job.marker)??null;
   if(job.walk!==null){view('walking');return}
   if(!waitForRoad())view('blocked');
   return
  }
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
   if(mayContinue&&job.retryObstructions&&retryWhen(job.marker)&&waitForRoad())return;
   const entrance=job.checkpoint&&Math.hypot(x-job.marker.x,y-job.marker.y)<=32;
   if(!entrance)job.onArrival=null;
   view(entrance?'entrance':'blocked')
  }
 }
 return {start,tick,cancel,obstruct}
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

export function findFootPath([x,y],[tx,ty],{width,maxNodes=Infinity,costAt=null,passable,cell=10,edgePassable=null}){
  const stride=Math.ceil(width/cell)+2;
  const point=n=>[((n%stride)+stride)%stride*cell,Math.floor(n/stride)*cell];
  function snap(a,b,from=false){
    let best=Infinity,key;
    for(let j=Math.round(b/cell)-2;j<=Math.round(b/cell)+2;j++)
      for(let i=Math.round(a/cell)-2;i<=Math.round(a/cell)+2;i++){
        const d=(a-i*cell)**2+(b-j*cell)**2;
        if(d<best&&passable(i*cell,j*cell)&&
           (!from||!edgePassable||edgePassable(a,b,i*cell,b)&&edgePassable(i*cell,b,i*cell,j*cell))){best=d;key=j*stride+i}
      }
    return key
  }
  const start=snap(x,y,true),end=snap(tx,ty);
  if(start==null||end==null)return [];
  const queue=[[start,0]],prev=new Map([[start,null]]),best=new Map([[start,0]]),closed=new Set();
  while(queue.length){
    if(prev.size+closed.size>maxNodes)return [];
    const [n,cost]=queue.pop();
    if(n===end)break;
    if(cost!==best.get(n))continue;
    const [a,b]=point(n);
    for(const d of [stride,-stride,1,-1]){
      const p=n+d;
      if((!costAt&&prev.has(p))||closed.has(p))continue;
      const [i,j]=point(p);
      if(!passable(i,j)){closed.add(p);continue}
      if(!passable((a+i)/2,(b+j)/2)||edgePassable&&!edgePassable(a,b,i,j))continue;
      const next=cost+cell+(costAt?costAt(i,j):0);
      if(next>=(best.get(p)??Infinity))continue;
      prev.set(p,n);best.set(p,next);
      const score=next+1.15*(Math.abs(i-tx)+Math.abs(j-ty));
      let l=0,r=queue.length;
      while(l<r){const m=(l+r)>>1;if(queue[m][2]>score)l=m+1;else r=m}
      queue.splice(l,0,[p,next,score]);
    }
  }
  if(!prev.has(end))return [];
  const result=[];for(let n=end;n!==null;n=prev.get(n))result.push(point(n));
  return result.reverse()
}

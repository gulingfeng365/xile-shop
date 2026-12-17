// Geometry gate for a future bounded two-port route. No route is enabled by
// this module alone. Use the existing shared transport phase to sample motion.
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export function pointSegmentDistance(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],len=x*x+y*y;
 const t=len?clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/len,0,1):0;
 return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t)
}
const overlaps=(a,b,c,d,i)=>Math.max(Math.min(a[i],b[i]),Math.min(c[i],d[i]))<=Math.min(Math.max(a[i],b[i]),Math.max(c[i],d[i]));
function segmentClearance(a,b,c,d){
 if(overlaps(a,b,c,d,0)&&overlaps(a,b,c,d,1)&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return 0;
 return Math.min(pointSegmentDistance(a,c,d),pointSegmentDistance(b,c,d),pointSegmentDistance(c,a,b),pointSegmentDistance(d,a,b))
}
function closedEdges(polygons){
 if(!Array.isArray(polygons)||!polygons.length)return [];
 if(polygons.some(p=>!Array.isArray(p)||!p.length||p.some(r=>!Array.isArray(r)||r.length<3||r.some(q=>!point(q)))))return [];
 return polygons.flatMap(p=>p.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]]).filter(([a,b])=>distance(a,b)>0)))
}
export function nearestMappedShore(p,polygons){
 if(!point(p))return null;
 const edges=closedEdges(polygons);
 return edges.length?Math.min(...edges.map(([a,b])=>pointSegmentDistance(p,a,b))):null
}
const dwell=10000,boardRadius=36,maxAccess=1536;
export function compileFerryPilot({spec,stations,land,coversSea,isLand,walkable}={}){
 const fail=code=>({ok:false,code});
 if(!spec||typeof spec.id!=='string'||!spec.id||!Array.isArray(spec.portIds)||spec.portIds.length!==2||
    spec.portIds[0]===spec.portIds[1]||!Array.isArray(spec.course)||
    spec.course.length<2||spec.course.length>256||!spec.course.every(point)||
    !Number.isFinite(spec.hullRadius)||spec.hullRadius<90||
    !Number.isFinite(spec.pace)||spec.pace<=0||spec.pace>.72||
    !(stations instanceof Map)||typeof coversSea!=='function'||typeof isLand!=='function'||typeof walkable!=='function')
  return fail('missing-authoritative-input');
 const edges=closedEdges(land);
 if(!edges.length)return fail('no-authoritative-coast');
 const portData=[];
 for(let k=0;k<2;k++){
  const name=spec.portIds[k],s=stations.get(name);
  if(!s||s.name!==name||!point(s.terminal)||!Array.isArray(s.access)||s.access.length<2||
     s.access.length>64||!s.access.every(point)||distance(s.terminal,s.access[0])>1)
   return fail('missing-walkable-pier');
  // A candidate cannot move or silently replace a registered port entrance.
  const berth=spec.course[k===0?0:spec.course.length-1],foot=s.access.at(-1);
  if(isLand(...s.terminal)!==true||distance(foot,berth)>spec.hullRadius+boardRadius)
   return fail('pier-not-at-berth');
  let length=0;
  for(let i=1;i<s.access.length;i++){
   const a=s.access[i-1],b=s.access[i],d=distance(a,b);
   length+=d;if(length>maxAccess)return fail('pier-access-too-far');
   const n=Math.max(1,Math.ceil(d/2));
   for(let m=0;m<=n;m++)if(walkable(a[0]+(b[0]-a[0])*m/n,a[1]+(b[1]-a[1])*m/n)!==true)
    return fail('pier-walk-obstructed');
  }
  portData.push({name,foot:[...foot],terminal:[...s.terminal]})
 }
 const legs=[[],[]];
 for(let k=0;k<2;k++){
  const line=k?spec.course.slice().reverse():spec.course;let at=0;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],d=distance(a,b);
   if(!d||isLand(...a)!==false||isLand(...b)!==false||coversSea(a,b,spec.hullRadius)!==true)
    return fail('unverified-water');
   if(edges.some(([c,e])=>segmentClearance(a,b,c,e)<=spec.hullRadius))
    return fail('course-crosses-coast-or-hull');
   const dt=d/spec.pace;legs[k].push({a:[...a],b:[...b],dt,at,length:d});at+=dt;
  }
 }
 const duration=legs.map(leg=>leg.reduce((result,p)=>result+p.dt,0));
 if(duration.some(t=>!Number.isFinite(t)||t<=0||t>=86400000))return fail('pilot-duration-out-of-range');
 const period=2*dwell+duration[0]+duration[1];
 return {ok:true,id:spec.id,portData,legs,duration,period}
}
export function ferryPilotAt(sharedPhaseMs,route){
 if(!route?.ok||!Number.isFinite(sharedPhaseMs)||sharedPhaseMs<0)return null;
 const cycle=Math.floor(sharedPhaseMs/route.period),q=sharedPhaseMs-cycle*route.period;
 const idx=q<route.duration[0]+dwell?0:1,t=q-(idx?route.duration[0]+dwell:0);
 const stopped=t<dwell,elapsed=Math.max(0,t-dwell);
 const segment=route.legs[idx].find(p=>elapsed<=p.at+p.dt)??route.legs[idx].at(-1);
 const ratio=clamp((elapsed-segment.at)/segment.dt,0,1);
 return {id:route.id,cycle,x:segment.a[0]+(segment.b[0]-segment.a[0])*ratio,
  y:segment.a[1]+(segment.b[1]-segment.a[1])*ratio,angle:Math.atan2(segment.b[1]-segment.a[1],segment.b[0]-segment.a[0]),
  atPort:stopped?route.portData[idx].name:null,to:route.portData[1-idx].name,
  pier:stopped?[...route.portData[idx].foot]:null}
}
export function ferryPilotAccess({voyage,point:feet,requestedPort,expectedId,worldRunning,freshFrame,walkable}={}){
 // Interactions can only use an actual stopped and rendered ferry, after
 // physically reaching the verification point at the end of the pier.
 return !!(worldRunning===true&&freshFrame===true&&expectedId&&expectedId===voyage?.id&&
  point(feet)&&point(voyage.pier)&&requestedPort===voyage.atPort&&
  distance(feet,voyage.pier)<boardRadius&&walkable?.(...feet)===true)
}

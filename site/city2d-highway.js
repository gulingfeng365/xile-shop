// Distances on the ribbon are in street pixels. No clock conversion or
// advance-to-destination timer is involved in private motoring.
import {roads,routes,seats} from './city2d-nation-data.js';
import {national,pixelsPerKm as unit} from './city2d-grid.js';
import {nearestSeat,project,streetPoint} from './city2d-nation.js';
import {cityNames} from './city2d-cities.js';
import {automobile,beams} from './city2d-vehicles.js';
import {groundPitch} from './city2d-projection.js';

const graph=seats.map(()=>[]),alignments=new Map();
if(national){
 for(const [level,,path,id] of routes)alignments.set(id,{level,path});
 for(const [a,b,km,id] of roads){
  graph[a].push({to:b,km,id});graph[b].push({to:a,km,id,reverse:true})
 }
}
export function routeEdges(a,b){
 if(!national||!graph[a]||!graph[b]||a===b)return [];
 const best=new Map([[a,0]]),previous=new Map(),visited=new Set();
 while(!visited.has(b)){
  let index,value=Infinity;
  for(const [i,d] of best)if(!visited.has(i)&&d<value){index=i;value=d}
  if(index==null)return [];
  visited.add(index);
  for(const edge of graph[index]){
   const d=value+edge.km;
   if(d>=(best.get(edge.to)??Infinity))continue;
   best.set(edge.to,d);previous.set(edge.to,{...edge,from:index})
  }
 }
 const list=[];
 for(let i=b;i!==a;i=previous.get(i).from)list.unshift(previous.get(i));
 return list
}

export function motorway(x,y,destination,{surveyOnly=false}={}){
 const from=nearestSeat(x,y),steps=routeEdges(from,destination);
 if(!steps.length)return;
 const line=[];
 function add([u,v],edge){
  const last=line.at(-1),a=u*unit,b=v*unit;
  if(last&&Math.hypot(a-last.a,b-last.b)<3)return;
  line.push({a,b,edge})
 }
 if(!surveyOnly)add(project(x,y),steps[0]);
 for(const step of steps){
  const {level,path}=alignments.get(step.id);
  step.level=level;
  for(const p of step.reverse?path.slice().reverse():path)add(p,step)
 }
 const path=[];
 function push(a,b,edge){
  const last=path.at(-1),d=last?Math.hypot(a-last.a,b-last.b):0;
  if(last&&d<.001)return;
  if(last){last.dx=(a-last.a)/d;last.dy=(b-last.b)/d}
  path.push({a,b,edge,at:(last?.at||0)+d});
  edge.end=path.at(-1).at
 }
 // Round survey vertices with tangent quadratic bends, bounded by both
 // neighbouring spans. Re-measure the driven length after rounding.
 for(const [i,{a,b,edge}] of line.entries()){
  if(!i||i===line.length-1){push(a,b,edge);continue}
  const p=line[i-1],q=line[i+1],u=p.a-a,v=p.b-b,r=q.a-a,s=q.b-b;
  const before=Math.hypot(u,v),after=Math.hypot(r,s);
  const cut=Math.min(.28*unit,before*.32,after*.32);
  const angle=Math.acos(Math.max(-1,Math.min(1,-(u*r+v*s)/(before*after))));
  if(angle<.001||angle>3.09){push(a,b,edge);continue}
  const n=Math.ceil(6+angle*36);
  for(let j=0;j<=n;j++){
   const t=j/n,l=(1-t)**2*cut/before,h=t*t*cut/after;
   push(a+u*l+r*h,b+v*l+s*h,t<=.5?edge:q.edge)
  }
 }
 const length=path.at(-1).at;
 function segment(distance){
  let lo=0,hi=path.length-1;
  while(hi-lo>1){
   const k=(lo+hi)>>1;
   if(path[k].at<=distance)lo=k;else hi=k
  }
  return lo
 }
 function projectLane(lo,distance,side,heading){
  const {a,b,dx,dy,at}=path[lo],offset=distance-at;
  return {x:a+dx*offset-dy*side,y:b+dy*offset+dx*side,heading,edge:path[lo+1].edge}
 }
 function point(distance,side=0){
  const lo=segment(distance),p=path[lo];
  return projectLane(lo,distance,side,Math.atan2(p.dy,p.dx))
 }
 function paintSampler(){
  // Each ribbon samples the same centerline distances at different offsets.
  // Remember the segment and tangent for this paint only, not world poses.
  const samples=new Map();
  return (distance,side=0)=>{
   let sample=samples.get(distance);
   if(!sample){
    const lo=segment(distance),p=path[lo];
    sample=[lo,Math.atan2(p.dy,p.dx)];
    if(samples.size<640)samples.set(distance,sample);
   }
   return projectLane(sample[0],distance,side,sample[1])
  }
 }
 return {x,y,from,destination,steps,length,point,paintSampler,at:0,side:56,cruise:false,speed:0}
}
export function drive(q,dt,gas,steer,brake,reverse,top,accel){
 if(brake||reverse){
  q.cruise=false;delete q.stopAt;delete q.pullOver
 }
 const moving=q.cruise||gas;
 const remaining=(q.stopAt??q.length)-q.at;
 const max=reverse?Math.min(156,top):q.pullOver?Math.min(top,Math.max(35,Math.sqrt(1800*remaining))):top;
 q.speed=Math.max(0,Math.min(max,q.speed+dt*(brake?-1450:moving?accel:-630)));
 const distance=q.speed*dt*(reverse?-1:1);
 const last=q.at;
 q.at=Math.max(0,Math.min(q.stopAt??q.length,last+distance));
 if(!q.at&&reverse)q.speed=0;
 const lanes=laneCount(q.point(q.at).edge.level);
 if(!q.pullOver)q.side=Math.max(44,Math.min(lanes*78-8,q.side+Math.abs(distance)*steer*.26));
 if(q.pullOver){
  q.side=Math.min(lanes*78+42,q.side+Math.abs(distance)*.35);
  if(q.at>=q.stopAt){q.speed=0;q.cruise=false}
 }
 const {x,y,heading,edge}=q.point(q.at,q.side);
 return {position:streetPoint(x/unit,y/unit),heading,edge,delta:q.at-last,arrived:q.at>=q.length}
}
function laneCount(level){return level>=3?3:level===2?2:1}
export function roadLabel(q){
 if(q.pullOver)return (q.pullOver==='exit'?'距下一出口 ':'应急靠边 ')+Math.ceil((q.stopAt-q.at)/24)+' 米';
 const edge=q.point(q.at).edge;
 return edge.id+' → '+cityNames[edge.to]+' '+(Math.max(0,edge.end-q.at)/unit).toFixed(1)+' km · 全程余 '+((q.length-q.at)/unit).toFixed(1)+' km'
}

const palettes=[
 ['#aac470','#d5cc79','#a1be66','#edd486','#99bc74'],
 ['#99b675','#b4c981','#84a465','#a6c473','#aec47d'],
 ['#dbc186','#dfb570','#aeb56c','#d3c485','#a7b363']
];
const sprites=new Map();
const hash=n=>(Math.imul(n^0x3257cd,0x45d9f3b)>>>0);
export function paintRoad(c,q,w,h,zoom,angle,t,vehicle,stamp){
 const center=q.point(q.at,q.side),co=Math.cos(angle),si=Math.sin(angle);
 const scale=Math.max(.62,Math.min(1.4,w/1120*zoom));
 const reach=Math.hypot(w,h/groundPitch)/scale*.5+500;
 const from=q.at-reach,to=q.at+reach,actors=[];
 const base=Math.floor(from/84)*84;
 const lanes=laneCount(center.edge.level),edge=lanes*78+15;
 const climate=Math.floor(center.y/unit/130)%3,colors=palettes[Math.abs(climate)];
 const trees=climate===0?'snow':null;
 const sample=q.paintSampler?.()??((at,side)=>q.point(at,side));
 function p(at,side){
  const point=sample(at,side),x=point.x-center.x,y=point.y-center.y;
  return {x:x*co-y*si,y:(x*si+y*co)*groundPitch,a:point.heading+angle}
 }
 c.save();c.translate(w/2,h/2);c.scale(scale,scale);
 const orbit=c.orbit;c.orbit=0;
 c.fillStyle=colors[1];c.fillRect(-reach,-reach,reach*2,reach*2);
 function ribbon(offset,width,color,start=base,end=to){
  const pts=[];
  for(let d=start;d<end;d+=84)pts.push(d);
  pts.push(end);c.beginPath();
  for(const d of pts){const a=p(d,offset-width/2);c.lineTo(a.x,a.y)}
  for(const d of pts.reverse()){const a=p(d,offset+width/2);c.lineTo(a.x,a.y)}
  c.closePath();c.fillStyle=color;c.fill()
 }
 function upright(at,side,paint){
  const {x,y}=p(at,side);
  if(Math.abs(x)>w/scale/2+300||Math.abs(y)>h/scale/2+300)return;
  actors.push({x,y,paint})
 }
 for(const s of [-1,1]){
  for(let n=Math.floor(from/630);n<=Math.floor(to/630);n++){
   const seed=hash(n*43+s*11+q.from),d=n*630;
   for(let i=0;i<3;i++){
    const offset=s*(edge+500+i*930);
    ribbon(offset,935,colors[(seed+i)%colors.length],d,d+632);
    for(let j=-4;j<=4;j++)ribbon(offset+j*98,13,'#fff2ab45',d+18,d+610)
   }
   if(seed%6===0)ribbon(s*(edge+642),84,'#65abb1',d,d+632);
   if(seed%7===0)upright(d+60,s*(edge+410),()=>{
    c.fillStyle='#5254404d';c.fillRect(-81,-23,210,40);
    c.fillStyle='#a2684c';c.fillRect(-90,-109,180,109);
    c.fillStyle='#ffe3ab';c.fillRect(-87,-102,148,99);
    c.fillStyle='#884630';c.fillRect(-96,-122,194,30);
    c.fillStyle='#d97547';c.fillRect(-92,-119,188,16);
    c.fillStyle='#407475';c.fillRect(-63,-74,43,41);c.fillRect(1,-74,37,71)
   })
  }
  for(let n=Math.floor(from/138);n<=Math.ceil(to/138);n++){
   const seed=hash(n*13+s);
   if(seed%8===0)continue;
   for(let j=0;j<3;j++){
    const kind=(seed+j)%3,key=kind+':'+trees;
    upright(n*138+seed%47,s*(edge+125+j*218+seed%121),()=>{
     if(!sprites.has(key))sprites.set(key,stamp(kind,trees));
     c.drawImage(sprites.get(key),-70,-160,140,177)
    })
   }
  }
 }
 ribbon(0,edge*2+222,'#94b466');ribbon(0,edge*2+96,'#b5a582');
 ribbon(0,edge*2+70,'#516057');ribbon(0,edge*2+60,'#7b827a');
 ribbon(0,edge*2+2,'#697571');
 for(const s of [-1,1]){
  ribbon(s*edge,4,'#fff3cb');
  ribbon(s*14,4,'#f9d674');
  for(let i=0;i<lanes;i++){
   for(const f of [27,68])ribbon(s*(i*78+f),10,'#47585627');
   if(i)for(let d=base;d<to;d+=168)ribbon(s*(i*78+15),4,'#f8f2db',d,d+78)
  }
  for(let d=base;d<to;d+=168)upright(d,s*(edge+31),()=>{
   c.fillStyle='#3d5249';c.fillRect(-3,-22,6,22);
   c.fillStyle='#fdf3cc';c.fillRect(-3,-24,6,14);
   c.fillStyle='#eb954a';c.fillRect(-3,-21,6,6)
  })
 }
 if(lanes>1){ribbon(0,20,'#465b57');ribbon(-2,14,'#d3cfb9');ribbon(-5,4,'#fff1ca')}
 for(let d=Math.ceil(from/2400)*2400;d<to;d+=2400){
  const at=d+720;
  upright(at,edge+94,()=>{
   c.fillStyle='#526255';c.fillRect(-4,-80,8,80);
   c.fillStyle='#174741';c.fillRect(-78,-136,156,60);
   c.strokeStyle='#fff2c5';c.lineWidth=2;c.strokeRect(-74,-132,148,52);
   c.font='bold 20px sans-serif';c.textAlign='center';c.fillStyle='#fff6d9';
   c.fillText(cityNames[center.edge.to]+' ↑',0,-109);
   c.font='16px sans-serif';c.fillText(center.edge.id+'  '+(Math.max(0,center.edge.end-at)/unit).toFixed(1)+' km',0,-88)
  })
 }
 // Vehicles are anchored to a lane and shared clock. Passing traffic has
 // a continuous position even when it enters the frame around a bend.
 for(let lane=0;lane<lanes;lane++){
  const offset=t*.001*(405+lane*62);
  for(let i=Math.floor((from+offset)/1100);i<=(to+offset)/1100;i++){
   const at=i*1100-offset+lane*371,side=-54-lane*78;
   const {a}=p(at,side);
   const choice=hash(i+lane*31);
   upright(at,side,()=>automobile(c,0,0,a+Math.PI,['#efb44c','#558991','#fff1cc','#b84533','#56636e'][choice%5],false,['sedan','van','compact','wagon'][choice%4],{pitch:groundPitch,spin:-t*.05}))
  }
 }
 const {heading}=center;
 beams(c,0,0,heading+angle,vehicle.style,vehicle.beam,groundPitch);
 actors.push({x:0,y:0,paint:()=>automobile(c,0,0,heading+angle,vehicle.color,vehicle.brake,vehicle.style,{...vehicle,pitch:groundPitch})});
 actors.sort((a,b)=>a.y-b.y);
 for(const {x,y,paint} of actors){c.save();c.translate(x,y);paint();c.restore()}
 c.orbit=orbit;c.restore()
}

// Short connectors between the surveyed alignment and the adjacent local
// network recur at kilometre intervals. Travel to them at the actual speed.
export function approach(q,kind){
 const next=(Math.floor(q.at/unit)+1)*unit;
 q.stopAt=Math.min(q.length,kind==='exit'?next:q.at+Math.max(980,q.speed*q.speed/1800));
 q.pullOver=kind;q.cruise=true
}
export function stopPanel(root,choose){
 const strip=document.createElement('aside');
 strip.id='roadStop';strip.hidden=true;strip.setAttribute('aria-live','polite');
 root.append(strip);
 return function render(mode,speed){
  strip.hidden=!mode;strip.replaceChildren();
  if(!mode)return;
  const title=document.createElement('strong');
  title.textContent=mode==='board'?'高速路边上车':mode==='exit'?'驶向下一处出口':'请求下车时 · '+speed+' km/h';
  const info=document.createElement('p');
  info.textContent=mode==='board'?'返回车道会消耗体力，请注意来车。':mode==='exit'?'车辆会沿当前道路驶出。制动可取消。':'直接下车可能受伤。违规停车按当前法典处理。';
  strip.append(title,info);
  const items=mode==='board'?[['board','确认上车'],['stay','留在路边']]:
   mode==='exit'?[['stay','取消驶出']]:[['exit','驶往出口'],['shoulder','应急靠边'],['lane','仍在车道下车'],['stay','继续行驶']];
  for(const [op,label] of items){
   const b=document.createElement('button');
   b.type='button';b.dataset.stop=op;b.textContent=label;
   b.onclick=()=>choose(op);strip.append(b)
  }
 }
}

// Only the short connection to the nearest surveyed entry may enter the
// ribbon. The national graph alone does not prove a drivable local ramp.
export function verifiedRoadMouth(route,position,sweptClear,{maxDistance=64}={}){
 if(!route?.steps?.length||typeof route.point!=='function')return {state:'no-road'};
 // Surveyed on the formal Joy City → Yunbu eastbound lane (T0087).
 // If the permanent road geometry changes, fall back to the real first point.
 const surveyed=route.from===0&&route.destination===1&&route.steps[0].id==='T0087'&&route.length>704?route.point(680,route.side):null;
 const at=surveyed&&Math.hypot(surveyed.x-7894119.913,surveyed.y-8349506.093)<.5?680:0;
 const target=route.point(at,route.side);
 if(![target?.x,target?.y,target?.heading,position?.x,position?.y,position?.heading].every(Number.isFinite))return {state:'no-entry'};
 if(Math.hypot(target.x-position.x,target.y-position.y)>maxDistance)return {state:'before-entry',target,at};
 const lead=route.point(Math.min(route.length,at+24),route.side);
 if(Math.cos(target.heading-position.heading)<.5||!sweptClear(position,target)||!sweptClear(target,lead))return {state:'blocked-entry',target,at};
 return {state:'ready',target,at};
}

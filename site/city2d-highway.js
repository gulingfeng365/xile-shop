// Distances on the ribbon are in street pixels. No clock conversion or
// advance-to-destination timer is involved in private motoring.
import {roads,routes,seats} from './city2d-nation-data.js';
import {national,pixelsPerKm as unit} from './city2d-grid.js';
import {nearestSeat,project,streetPoint} from './city2d-nation.js';
import {cityNames} from './city2d-cities.js';
import {automobile,beams} from './city2d-vehicles.js?v=w63owner2-r338-r849-transport-qa-v1';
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

export function motorway(x,y,destination,{surveyOnly=false,expressId}={}){
 const from=nearestSeat(x,y);
 const direct=expressId&&graph[from]?.find(e=>e.id===expressId&&e.to===destination&&alignments.get(e.id)?.level===3);
 const steps=expressId?(direct?[{...direct,from}]:[]):routeEdges(from,destination);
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
 function point(distance,side=0){
  let lo=0,hi=path.length-1;
  while(hi-lo>1){
   const k=(lo+hi)>>1;
   if(path[k].at<=distance)lo=k;else hi=k
  }
  const {a,b,dx,dy,at}=path[lo],offset=distance-at;
  const edge=path[hi].edge;
  return {x:a+dx*offset-dy*side,y:b+dy*offset+dx*side,heading:Math.atan2(dy,dx),edge}
 }
 return {x,y,from,destination,gates:roadGates(steps),steps,length,point,at:0,side:56,cruise:false,speed:0}
}
// Distance in street units, dt in real seconds. Integrate the partial
// interval before reaching the cap (or zero) even on a slow frame.
export function roadMotion(v,dt,gas,brake,top,accel){
 // Responsive launch and low-speed parking, then the original power
 // curve at cruising speed. Split the frame exactly at the speed knee.
 const cap=Math.max(0,top),knee=Math.min(180,cap);
 let speed=Math.max(0,Math.min(v,cap)),distance=0,left=Math.max(0,dt);
 const segment=(a,end)=>{
  if(!left||!a)return;
  const elapsed=Math.max(0,Math.min(left,(end-speed)/a));
  const next=elapsed===left?speed+a*elapsed:end;
  distance+=(speed+next)*.5*elapsed;
  left-=elapsed;
  speed=next
 };
 if(brake)segment(-340,0);
 else if(gas){
  if(speed<knee)segment(accel*.44,knee);
  segment(accel*.28,cap)
 }else{
  if(speed>knee)segment(-85,knee);
  segment(-124,0)
 }
 return {speed:Math.max(0,Math.min(cap,speed)),distance:distance+left*speed}
}
export function roadGates(steps){
 const gates=[];
 let start=0;
 for(const edge of steps){
  if(edge.level===3){
   const at=start+Math.min(2400,(edge.end-start)/3);
   gates.push({at,id:edge.id,from:edge.from,to:edge.to,fee:2,paid:false})
  }
  start=edge.end
 }
 return gates
}
export function passGate(q,gate,method){
 if(!gate||gate.paid||!q.gates.includes(gate)||q.at<gate.at-1||q.at>gate.at+1||
    (method==='ETC'?(!q.etc||q.speed>134):method!=='人工'||q.speed>0))return false;
 if(!q.issue?.(gate,method))return false;
 gate.paid=true;
 q.receipt={gate,method};
 return true
}
export function roadAccount(store,key){
 const empty=()=>({etc:false,balance:100,log:[]});
 function read(){
  try{
   const data=JSON.parse(store.getItem(key));
   if(typeof data?.etc==='boolean'&&Number.isSafeInteger(data.balance)&&data.balance>=0&&data.balance<=100&&Array.isArray(data.log))return data
  }catch{}
  return empty()
 }
 function save(data){
  try{store.setItem(key,JSON.stringify(data));return true}catch{return false}
 }
 return {read,enable:etc=>save({...read(),etc}),refill:()=>save({...read(),balance:100}),
  issue(g,method){
   const d=read();
   if(method==='ETC'&&!d.etc||d.balance<g.fee)return false;
   d.balance-=g.fee;
   d.log=[{id:g.id,from:g.from,to:g.to,method,fee:g.fee,at:Date.now()},...d.log].slice(0,20);
   return save(d)
  }}
}
export function roadClass(edge){
 return ['联络道','州内公路','市际公路','高速公路'][edge.level]+' '+edge.id
}
export function expressLinks(){
 return roads.filter(r=>alignments.get(r[3])?.level===3).map(([from,to,km,id])=>({from,to,km,id}))
}
export function drive(q,dt,gas,steer,brake,reverse,top,accel){
 if(brake||reverse){
  q.cruise=false;delete q.stopAt;delete q.pullOver
 }
 const moving=q.cruise||gas;
 const remaining=(q.stopAt??q.length)-q.at;
 const gate=q.gates?.find(g=>!g.paid);
 const gap=gate?gate.at-q.at:Infinity;
 if(q.failedGate&&(q.failedGate!==gate||gap>0))delete q.failedGate;
 const target=q.etc?unit*20/3600:0;
 const limit=[40,60,90,120][q.point(q.at).edge.level]??90;
 const max=reverse?Math.min(156,top):Math.min(top,limit*unit/3600,
  q.pullOver?Math.max(35,Math.sqrt(360*Math.max(0,remaining))):Infinity,
  gate?Math.max(12,Math.sqrt(target*target+360*Math.max(0,gap))):Infinity);
 const motion=roadMotion(q.speed,dt,moving,brake,max,accel);
 q.speed=motion.speed;
 const last=q.at;
 q.at=Math.max(q.official?(q.entryAt??0):0,Math.min(q.stopAt??q.length,gate?.at??Infinity,last+motion.distance*(reverse?-1:1)));
 if(gate&&q.at===gate.at&&!reverse){
  q.speed=Math.min(target,q.speed);
  if(q.failedGate===gate||!passGate(q,gate,'ETC')){
   if(q.official&&q.etc&&q.waitingGate!==gate)q.resumeCruise=q.cruise;
   q.speed=0;q.cruise=false;q.failedGate=gate;q.waitingGate=gate
  }
 }
 if(reverse||q.waitingGate?.paid)delete q.waitingGate;
 const distance=q.at-last;
 if(q.at===(q.official?(q.entryAt??0):0)&&reverse)q.speed=0;
 const lanes=laneCount(q.point(q.at).edge.level);
 if(!q.pullOver){
  // Fine corrections around centre, with full travel for parking.
  const axis=Math.min(1,Math.max(-1,steer));
  const steering=axis*(.6+.4*Math.abs(axis));
  const gain=.32-.12*Math.min(1,q.speed/500);
  q.side=Math.max(44,Math.min(lanes*78-8,q.side+Math.abs(distance)*steering*gain))
 }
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
 const g=q.gates?.find(g=>!g.paid);
 if(q.receipt&&q.at>=q.receipt.gate.at&&q.at-q.receipt.gate.at<1800)return q.receipt.method+' 已扣 2 '+(q.official?'联邦币':'点')+' · 放行';
 if(g&&g.at-q.at<12000)return g.id+' 收费站 '+Math.ceil((g.at-q.at)/24)+' 米 · '+(q.etc?'ETC 20 km/h':'人工停车')+' · 2 '+(q.official?'联邦币':'点');
 return roadClass(edge)+' → '+cityNames[edge.to]+' '+(Math.max(0,edge.end-q.at)/unit).toFixed(1)+' km · 全程余 '+((q.length-q.at)/unit).toFixed(1)+' km'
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
 function p(at,side){
  const point=q.point(at,side),x=point.x-center.x,y=point.y-center.y;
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
 for(const g of q.gates??[]){
  if(g.at<from-260||g.at>to+260)continue;
  const at=g.at+124,open=g.paid;
  ribbon(124,224,'#245f60',at-175,at+164);
  for(let i=0;i<3;i++){
   const side=54+78*i;
   ribbon(side-39,10,'#e6b952',at-145,at+136);
   ribbon(side,62,open?'#82eab4':'#fff5db',at-67,at-60);
   if(!open)for(let j=0;j<6;j++)ribbon(side-30+j*12,12,j%2?'#f7f7ed':'#ce4b39',at-8,at+2);
   upright(at,side-36,()=>{
    c.fillStyle='#163f48';c.fillRect(-8,-60,16,60);
    c.fillStyle='#fff0c6';c.fillRect(-6,-39,12,14);
    c.fillStyle=open?'#76fbc6':'#ff7154';c.fillRect(-5,-55,10,10)
   })
  }
  upright(at,132,()=>{
   c.save();c.fillStyle='#103d41';c.fillRect(-131,-116,262,58);
   c.fillStyle='#c6ede2';c.fillRect(-131,-116,262,4);
   c.textAlign='center';c.font='bold 17px sans-serif';c.fillStyle='#fff';
   c.fillText(g.id+' · '+cityNames[g.from]+'收费站',0,-91);
   c.fillStyle=open?'#8cfac7':'#ffe19a';c.font='bold 15px sans-serif';
   c.fillText(open?'已缴费  ↑  放行':q.etc?'ETC  ↓  20 km/h':'人工收费  ·  停车缴费',0,-68);c.restore()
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
export function verifiedRoadMouth(route,position,sweptClear,{maxDistance=64,canEnter}={}){
 if(!route?.steps?.length||typeof route.point!=='function')return {state:'no-road'};
 // Surveyed on the formal Joy City → Yunbu eastbound lane (T0087).
 // If the permanent road geometry changes, fall back to the real first point.
 const surveyed=route.from===0&&route.destination===1&&route.steps[0].id==='T0087'&&route.length>704?route.point(680,route.side):null;
 let at=surveyed&&Math.hypot(surveyed.x-7894119.913,surveyed.y-8349506.093)<.5?680:0;
 if(canEnter){
  const last=Math.min(2120,route.length-24);
  const safe=d=>canEnter(route.point(d,route.side))&&canEnter(route.point(d+24,route.side));
  if(!safe(at)){
   at=0;
   while(at<=last&&!safe(at))at+=24;
   if(at>last)return {state:'no-entry'}
  }
 }
 const target=route.point(at,route.side);
 if(![target?.x,target?.y,target?.heading,position?.x,position?.y,position?.heading].every(Number.isFinite))return {state:'no-entry'};
 if(Math.hypot(target.x-position.x,target.y-position.y)>maxDistance)return {state:'before-entry',target,at};
 const lead=route.point(Math.min(route.length,at+24),route.side);
 if(Math.cos(target.heading-position.heading)<.5||!sweptClear(position,target)||!sweptClear(target,lead))return {state:'blocked-entry',target,at};
 return {state:'ready',target,at};
}

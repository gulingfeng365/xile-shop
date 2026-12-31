// Passenger information follows the very same stop order, physical mileage
// and motion clock as the booked ride. This view has no ticketing capability.
import {metre} from './city2d-grid.js';
import {tramSites} from './city2d-rebuild-link-tram.js';
import {clamp01,motionTime} from './city2d-rebuild-link-motion.js';

const ink='#10373b',paper='#fffae9',mint='#8fe2c8',gold='#ffd071';
const tramNames=new Map();
for(const s of tramSites){
  if(!tramNames.has(s.city))tramNames.set(s.city,[]);
  tramNames.get(s.city)[s.index]=s.name;
}
const profiles=new WeakMap();
function profile(leg){
  if(profiles.has(leg))return profiles.get(leg);
  const count=leg.stops,total=leg.km*1000;
  if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(total)||total<=0)return null;
  const stops=[{name:leg.from,metres:0}];
  if(leg.mode==='tram'){
    const names=tramNames.get(leg.city),index=leg.origin.index;
    if(names?.[index]!==leg.from)return null;
    for(let i=1;i<=count;i++){
      const name=names[index+i*leg.direction];
      if(!name)return null;
      stops.push({name,metres:total*i/count});
    }
  }else if(leg.mode==='bus'){
    if(leg.sections?.length!==count)return null;
    let metres=0;
    for(const [i,c] of leg.sections.entries()){
      if(c.from!==stops[i].name||!(c.length>0))return null;
      metres+=c.length/metre;
      stops.push({name:c.to,metres});
    }
    if(Math.abs(metres-total)>.000001)return null;
  }else return null;
  if(stops.at(-1).name!==leg.to)return null;
  profiles.set(leg,stops);
  return stops;
}

export function surfaceDisplay(v){
  const {pose:p,model,motion}=v,leg=model?.leg;
  if(!leg||!p||p.legacy||!['bus','tram'].includes(leg.mode)||
     !['wait','board','ride','alight','platform'].includes(p.stage))return null;
  const stops=profile(leg),r=p.run;
  if(!stops||!r||!motionTime(motion)||p.disrupted)return null;
  const count=stops.length-1,total=stops[count].metres;
  const end=p.stage==='platform'||p.stage==='alight'||motion>=r.arriveMs;
  // The last safe physical door crossing may already have passed when a
  // client resumes. The destination is still the originally booked stop.
  const fraction=end?1:clamp01(p.vehicle?.progress??0);
  const time=i=>i===count?r.arriveMs:leg.mode==='tram'?
    r.dockMs+(r.arriveMs-r.dockMs)*i/count:Math.ceil(r.phase+leg.sections[i].elapsed);
  let next=1;
  while(next<count&&motion>=time(next))next++;
  // A tram also pauses at signals. Such a pause has no named passenger stop.
  const at=end?leg.to:p.vehicle?.atStop??null;
  const waiting=['wait','board'].includes(p.stage)||motion<r.departMs;
  const name=end||waiting?leg.to:stops[next].name;
  const metres=total*fraction;
  return {at,waiting,end,stops,fraction,name,remaining:end?0:count-next+1,
    remainingM:Math.max(0,total-metres),nextM:end?0:Math.max(0,stops[next].metres-metres),
    nextMs:end?0:Math.max(0,time(next)-motion),durationMs:r.arriveMs-r.departMs};
}

export function drawSurfaceDisplay(c,v,w,h,g){
  const q=surfaceDisplay(v);
  if(!q)return 0;
  const {rect,text,line,dot,metres,duration}=g;
  const height=Math.min(73,Math.max(33,h*.213));
  const pad=Math.min(24,Math.max(10,w*.033)),size=Math.min(17,Math.max(10.4,height*.265));
  const y=height*.34,strip=height*.753,width=w-2*pad;
  const project=m=>pad+width*m/q.stops.at(-1).metres;
  const next=q.end?'到达 ':q.waiting?'乘至 ':'下一站 ';
  const value=q.end?(v.pose.stage==='platform'?'步行出站':'按提示下车'):q.waiting?'乘车 '+duration(q.durationMs):
    metres(q.nextM)+' · '+duration(q.nextMs);
  const remaining=q.end?'目的站':(q.waiting?'乘 ':'还剩 ')+q.remaining+' 站';
  rect(c,0,0,w,height,ink);
  text(c,next+q.name,pad,y,size,paper,width*(w<350?.52:.48));
  if(w>=350)text(c,remaining,w*.586,y,size*.89,mint,width*.18,'center');
  text(c,value,w-pad,y,size*.94,gold,width*(w<350?.46:.31),'right');
  const x=pad+width*q.fraction;
  line(c,pad,strip,w-pad,strip,'#598389',2.6);
  if(x>pad)line(c,pad,strip,x,strip,mint,3.2);
  for(const [i,stop] of q.stops.entries()){
    const u=project(stop.metres),terminal=i===0||i===q.stops.length-1;
    const r=terminal?3.3:Math.min(2.5,width/q.stops.length*.21);
    dot(c,u,strip,r,u<=x?mint:paper);
    if(!q.waiting&&!q.end&&stop.name===q.name)dot(c,u,strip,r*.66,ink);
  }
  dot(c,x,strip,4.8,gold);dot(c,x,strip,2.2,ink);
  return height;
}

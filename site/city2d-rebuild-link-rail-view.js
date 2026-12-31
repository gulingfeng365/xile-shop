// Passenger-facing railway section and carriage display. These functions
// consume the host's visit and current physical pose, never a local ETA.
import {consist} from './city2d-terminal.js';
import {metre} from './city2d-grid.js';
import {railRunProfile} from './city2d-rail-time.js';
import {stationEntry} from './city2d-rebuild-link-visit.js';
import {clamp01} from './city2d-rebuild-link-motion.js';

const ink='#10373b',paper='#fffbea',mint='#90e5c7',gold='#ffd071';
const limit=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const railway=l=>l?.mode==='rail'||l?.mode==='hsr';
const gate=station=>station.checkpoint==='ordinaryRail'?'02 普铁':'01 高铁';
const travelled=(spans,t)=>spans.reduce((d,s)=>d+s.length*clamp01((t-s.start)/s.elapsed),0);
const sum=spans=>spans.reduce((d,s)=>d+s.length,0);
function lift(span,t){
  // Both lifts have their own car. It leaves its first landing after
  // boarding and stays at the other landing until the walk is reversed.
  const progress=clamp01((t-span.start)/span.elapsed);
  return {progress,doors:Math.max(clamp01((span.start-t)/2e3),
    clamp01((t-span.start-span.elapsed)/2e3))};
}
export function railCrossing({leg,visit},pose){
  if(!railway(leg)||!['enter','exit','outside'].includes(pose.stage))return null;
  const entering=pose.stage==='enter',origin=entering||!!pose.cancelled;
  const station=origin?leg.origin:leg.destination;
  const walk=origin?stationEntry(leg,visit):station.access;
  const spans=walk.spans,i=spans.findIndex(s=>s.vertical),j=spans.findLastIndex(s=>s.vertical);
  if(i<1||j!==spans.length-1||j<=i+1)return null;
  const forward=entering||!!pose.finishingLift;
  const t=Math.round(walk.durationMs*(forward?pose.progress:1-pose.progress));
  const hall=spans.slice(0,i),bridge=spans.slice(i+1,j);
  const first=lift(spans[i],t),last=lift(spans[j],t);
  const hallM=sum(hall),bridgeM=sum(bridge),rise=spans[i].length;
  const part=t<spans[i-1].end?'hall':t<spans[i].end?'first':
    t<spans[j-1].end?'bridge':t<spans[j].end?'last':'platform';
  const fraction=clamp01(travelled(hall,t)/hallM),across=clamp01(travelled(bridge,t)/bridgeM);
  return {name:station.name,gate:gate(station),part,forward,
    hallM,bridgeM,rise,distanceM:walk.distanceM,first,last,fraction,across,
    height:clamp01(pose.heightM/rise)};
}

export function drawRailCrossing(c,v,w,h,g){
  const a=railCrossing(v.model,v.pose);
  if(!a)return false;
  const {rect,line,text,poly,gradient,city,player,hues,metres}=g;
  const accent=hues[v.model.leg.mode],s=limit(Math.min(w/375,h/202),.4,2);
  const caption=limit(h*.15,17,32),base=h-caption;
  const size=Math.min(58,45*s),top=base*.47;
  const start=w*.075,x=w*.415,u=w*.90;
  const shaft=17*s,roof=top-size-15*s;
  city(c,w,base);
  // Original ticket hall, selected checkpoint and accessible route.
  rect(c,0,0,x,base,gradient(c,0,base,'#b8dae0','#faf0c9'));
  rect(c,0,0,x,top*.67,ink);
  rect(c,0,top*.67-3,x,3,gold);
  const font=limit(s*14,9,22);
  text(c,a.name,x*.48,top*.208,font,paper,x*.87,'center');
  text(c,a.gate+' 检票口',x*.48,top*.47,font*.85,mint,x*.87,'center');
  const sill=base-size*.51;
  for(let k=0;k<6;k++){
    const dx=k*x/6;
    rect(c,dx,top*.67,x/6-2,sill-top*.67,gradient(c,top*.67,sill-top*.67,'#6b9dae','#dce8d1'));
    poly(c,'#f8ffff33',dx,top*.67,dx+x*.051,top*.67,dx,sill);
  }
  rect(c,0,sill,x,base-sill,'#abc3b9');
  line(c,0,sill,x,sill,'#536e6d',2*s);
  for(let k=0;k<3;k++){
    const bx=(.05+k*.077)*x;
    rect(c,bx+2*s,base-9*s,3*s,9*s,ink);
    rect(c,bx,base-21*s,x*.067,15*s,'#96583e',2*s);
    rect(c,bx,base-21*s,x*.067,10*s,'#dfac65',2*s);
  }
  const gateX=x*.655;
  for(const sign of [-1,1]){
    const gx=gateX+sign*11*s;
    rect(c,gx-3*s,base-29*s,6*s,29*s,ink,1.5*s);
    rect(c,gx-2*s,base-27*s,4*s,5*s,mint,1.5*s);
  }
  // Upper walkway side elevation. Separate scales for hall and crossing
  // leave room for the two shafts even on a 320 px portrait screen.
  rect(c,x,roof,u-x,top-roof,'#dbe9dc80');
  line(c,x,roof,u,roof,ink,5*s);
  line(c,x,roof+4*s,u,roof+4*s,'#fcf2ca',2*s);
  const panels=Math.max(2,Math.round((u-x)/(42*s)));
  for(let k=1;k<panels;k++){
    const q=x+k*(u-x)/panels;
    line(c,q,roof,q,top,'#49716c',2*s);
    line(c,q,roof+7*s,q+(u-x)*.26/panels,top-20*s,'#ffffff80',2*s);
  }
  line(c,x,top-11*s,u,top-11*s,'#36545a',2*s);
  line(c,x,top+2*s,u,top+2*s,ink,7*s);
  line(c,x,top,u,top,'#ffedbf',2*s);
  const railY=base*.94;
  for(let i=0;i<2;i++){
    const center=x+(u-x)*(.335+i*.33),half=(u-x)*.103;
    rect(c,center-half,railY,half*2,3*s,'#433a33');
    for(const side of [-1,1]){
      const dx=center+side*half*.61;
      rect(c,dx-2*s,railY-4*s,4*s,5*s,'#495961');
      rect(c,dx-4*s,railY-6*s,8*s,2*s,'#bec7c2');
    }
  }
  const arrowSize=limit(s*5,3,9),mid=(x+u)/2;
  rect(c,mid-(u-x)*.32,top+10*s,(u-x)*.64,21*s,ink,3*s);
  text(c,metres(a.rise)+' 天桥',mid,top+20*s,font*.84,mint,(u-x)*.6,'center');
  for(const [cx,l,descending] of [[x,a.first,false],[u,a.last,true]]){
    const cy=base-(base-top)*(descending?1-l.progress:l.progress);
    rect(c,cx-shaft,roof-3*s,2*shaft,base-roof+7*s,ink,3*s);
    rect(c,cx-shaft+3*s,roof,2*shaft-6*s,base-roof,'#507b7b');
    for(const dy of [top,base])line(c,cx-shaft,dy,cx+shaft,dy,'#bfdbcc',2*s);
    rect(c,cx-shaft+2*s,cy-size-7*s,2*shaft-4*s,size+7*s,'#e3ba7c',2*s);
    rect(c,cx-shaft+4*s,cy-size-4*s,2*shaft-8*s,size+4*s,'#badad6');
    for(const sign of [-1,1]){
      const dx=(shaft-4*s)*(1-l.doors);
      rect(c,cx+sign*(shaft-4*s)-(sign>0?dx:0),cy-size-4*s,dx,size+4*s,'#658f9877');
    }
  }
  rect(c,0,base,w,caption,'#e7dcb9');
  rect(c,0,base,w,2,accent);
  const px=start+(x-start)*a.fraction+(u-x)*a.across;
  const py=base-(base-top)*a.height;
  const sign=a.forward?1:-1;
  player(c,v,px,py-1,size,v.pose.vertical?0:2*Math.sin(v.motion/150),sign);
  const labelY=base+caption*.53;
  text(c,'站厅',x*.32,labelY,font*.87,ink,x*.46,'center');
  text(c,metres(a.distanceM)+' · 站内全程',w*.5,labelY,font*.87,ink,w*.45,'center');
  text(c,'站台',u,labelY,font*.87,ink,w*.17,'center');
  for(const q of [w*.243,w*.774])
    poly(c,accent,q-sign*arrowSize,labelY-arrowSize,q+sign*arrowSize,labelY,q-sign*arrowSize,labelY+arrowSize);
  return true;
}

export function railDisplay(v){
  const l=v.model?.leg,p=v.pose;
  if(!railway(l)||!p)return null;
  const inCar=p.stage==='ride',arrived=p.stage==='platform'||p.stage==='alight'||p.progress===1&&inCar;
  const station=arrived?l.destination:l.origin;
  const progress=inCar?p.progress:arrived?1:0;
  const express=l.mode==='hsr';
  let speed=null;
  if(inCar&&!p.legacy&&p.run&&p.vehicle){
    const q=railRunProfile(l.km,!express);
    const t=clamp01((v.motion-p.run.departMs)/(p.run.arriveMs-p.run.departMs))*q.duration;
    speed=Math.round(3.6*q.peak*clamp01(Math.min(t/q.up,(q.duration-t)/q.down)));
  }
  return {name:station.name,service:l.service,gate:gate(station),inCar,
    speed,progress,remainingM:(1-progress)*l.km*1000,
    vehicles:consist.cars,trainM:consist.cars*consist.pitch/metre,
    label:p.vehicle?.grade==='bridge'?'桥上':p.vehicle?.grade==='approach'?'引桥':'',
    carPresent:!!p.vehicle,door:p.vehicle?.doors??0};
}

export function drawRailDisplay(c,v,w,h,g){
  const q=railDisplay(v);
  if(!q)return 0;
  const {rect,text,line,dot,metres,hues}=g;
  const s=limit(w/380,.76,1.45),size=limit(Math.min(h*.075,13*s),10,18);
  const height=limit(h*.22,24,60),y=height*.416;
  const pad=Math.max(8,12*s),mid=w*.5;
  const accent=hues[v.model.leg.mode];
  rect(c,0,0,w,height,ink);
  if(q.inCar){
    const speed=q.speed==null?'':q.speed+' 公里/时';
    text(c,speed,pad,y,size,paper,w*.36);
    text(c,q.label,mid,y,size,mint,w*.17,'center');
    text(c,'剩余 '+metres(q.remainingM),w-pad,y,size,gold,w*.38,'right');
    const a=height*.78;
    line(c,pad,a,w-pad,a,'#50797b',3);
    const x=pad+(w-pad*2)*q.progress;
    line(c,pad,a,x,a,mint,3);
    for(const end of [pad,w-pad])dot(c,end,a,2.4,paper);
    dot(c,x,a,4,gold);dot(c,x,a,2,ink);
  }else{
    text(c,q.name,pad,y,size,paper,w*.30);
    text(c,q.gate,mid,y,size,mint,w*.25,'center');
    const label=q.vehicles+' 节 · '+Math.round(q.trainM)+' 米';
    text(c,label,w-pad,y,size,gold,w*.31,'right');
    const span=(w-pad*2)/q.vehicles;
    for(let i=0;i<q.vehicles;i++){
      const x=pad+i*span,dy=height*.66,hh=height*.18;
      rect(c,x,dy,span-2,hh,q.carPresent?paper:'#67878b',hh*.43);
      rect(c,x+span*.13,dy+hh*.28,span*.64,hh*.4,q.carPresent?accent:ink,hh*.18);
      if(q.carPresent)rect(c,x+span*.84,dy+hh*.14,span*.08,hh*.72,q.door===1?'#269d73':accent);
    }
  }
  return height;
}

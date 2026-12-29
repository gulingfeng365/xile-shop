// Simulator-only overlays. The signed street pose stays at the desk while
// the camera follows a local prediction of the replayable aircraft state.
import {airFlight} from './city2d-rebuild-air-jet.js';
import {airAirport} from './city2d-rebuild-air-airport.js';
import {jet} from './city2d-rebuild-air-plane.js';
import {simFinished,simAid} from './city2d-rebuild-air-sim.js';
import {simPath,simGuide,simTarget,runwayRelative} from './city2d-rebuild-air-guidance.js';
import {compass,offsetM} from './city2d-rebuild-air-space.js';
import {drawCockpit} from './city2d-rebuild-air-cockpit.js';
import {drawAirChart} from './city2d-rebuild-air-chart.js';
import {drawChase} from './city2d-rebuild-air-chase.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {sampleSegment} from './city2d-rebuild-air-course.js';
import {box,line,poly,dot,arc,type,fade,distanceText,clamp,gold,ink,storm,ivory,jade,mist,pine}
  from './city2d-rebuild-air-art.js';

const pi=Math.PI,peach='#ffbc8c';
const airspeed=x=>Math.round(x)+' m/s';
const heading=x=>String(compass(x)).padStart(3,'0')+'°';
const signed=(x,d=0)=>{const t=x.toFixed(d);return Number(t)===0?(0).toFixed(d):(x>0?'+':'')+t};
const phases={
  'line-up':'对正跑道','takeoff-roll':'起飞滑跑',climb:'爬升',outbound:'离场转弯',
  enroute:'巡航',inbound:'进场转弯',approach:'最后进近','landing-roll':'着陆滑跑',
  parked:'停稳',missed:'复飞爬升',crosswind:'一转弯',downwind:'绕场',base:'转入进近'
};
const reasons={
  runway:'飞出跑道保护范围',gear:'接地时起落架未锁定',alignment:'接地姿态或方向不稳',
  'touch-speed':'接地空速超限',sink:'接地下降过快',stall:'空速过低',
  overspeed:'空速或放轮速度超限',ceiling:'超出训练高度',airspace:'偏出训练航路',
  terrain:'低于地形或建筑净空',missed:'未在跑道内接地',fuel:'已到续航或训练时限'
};
function menu(c,w,h,frame){
  const site=airAirport(frame.itinerary.from);
  const plan=airFlight(frame.selectedService??site.doors[0].service,site.id);
  if(!plan)return;
  const {to,marks}=plan;
  const narrow=w<500||h<240,fs=narrow?13:17;
  const span=Math.min(740,w-14),x=(w-span)/2;
  box(c,fade(c,0,h,w,0,'#163844','#226455'),0,0,w,h);
  const cx=w*.78,cy=h*.30,r=Math.min(span*.19,h*.28);
  for(let i=1;i<4;i++)arc(c,'#98facc31',1,cx,cy,i*r*.34);
  for(let i=0;i<12;i++)line(c,'#92cff522',1,cx,cy,cx+r*Math.cos(i*pi/6),cy+r*Math.sin(i*pi/6));
  if(h>80)drawJet(c,{x:cx,y:cy,heading:-.63,scale:r/145,shadow:4});
  type(c,'驾驶模拟   /   '+plan.service,x+8,h*.105,fs-1,jade,'left',span*.54);
  type(c,site.name+'  →',x+8,h*.265,fs,ivory,'left',span*.54);
  type(c,to.name,x+8,h*.418,fs+6,gold,'left',span*.54);
  const rowH=clamp(h*.235,23,72),mid=h*.68;
  const presentation=[
    ['参考航程',distanceText(plan.airborneM)],
    ['出发跑道',site.designator+' · '+site.lengthM+' m'],
    ['落地跑道',to.designator+' · '+to.lengthM+' m']
  ];
  for(const [i,[label,value]] of presentation.entries()){
    const width=span/3-4,left=x+i*span/3+2;
    box(c,'#113b40',left,mid-rowH/2,width,rowH,7);
    if(rowH>30)type(c,label,left+width/2,mid-rowH*.2,fs-2,mist,'center',width-8);
    type(c,value,left+width/2,mid+(rowH>30?rowH*.17:0),fs,ivory,'center',width-8);
  }
  const minutes=Math.ceil((marks.touchMs-marks.rollMs)/60000);
  const hint='全程约 '+minutes+' 分钟 · 着陆练习从跑道前 2.4 公里开始';
  if(h>92)type(c,hint,w/2,h*.902,fs-1,ivory,'center',span-10,false);
}

// Draw the upcoming centreline in perspective, across both turns and
// changes in slope. No marker can reposition a plane that missed a gate.
function pathCue(c,{model:s,plan,guidance:g},projection){
  if(s.status!=='flight'||g.remainingM<90)return;
  const {world,screen,scale}=projection;
  const view=q=>{
    const d=world(q.point,q.elevationM+2.05);
    return d[2]>5?screen(d):null;
  };
  const rate=clamp(s.speedMps,40,180);
  for(const seconds of [9,6,3]){
    const t=simTarget(plan,s,g.trackM+rate*seconds);
    if(!t)continue;
    const width=Math.max(8,rate*.15);
    const left=offsetM(t.point,t.heading-pi/2,width),right=offsetM(t.point,t.heading+pi/2,width);
    const vertices=[];
    for(const [point,z] of [[left,.46],[right,.46],[right,-.46],[left,-.46]]){
      const p=view({point,elevationM:t.elevationM+z*width});
      if(p)vertices.push(p);
    }
    if(vertices.length!==4)continue;
    const stop=seconds===3?jade:'#ddffebd0';
    const stroke=clamp(scale/520,.95,1.7);
    for(let j=0;j<4;j++){
      const a=vertices[j],mix=b=>[a[0]*.78+b[0]*.22,a[1]*.78+b[1]*.22];
      const row=[...mix(vertices[(j+3)%4]),...a,...mix(vertices[(j+1)%4])];
      line(c,'#0b364985',stroke+1.6,...row);line(c,stop,stroke,...row);
    }
  }
}

const mapRoutes=new WeakMap();
function chart(c,w,h,flight){
  const {plan,model:s,guidance:g}=flight;
  const path=simPath(plan,!!s.loop);
  let points=mapRoutes.get(path);
  if(!points){
    points=[];
    for(const p of path.parts){
      const n=p.curve?Math.ceil(p.lengthM/160):1;
      for(let i=0;i<n;i++)points.push(sampleSegment(p,p.lengthM*i/n).point);
    }
    points.push(plan.to.center);mapRoutes.set(path,points);
  }
  const range=clamp(Math.min((g.remainingM+3000)*1.25,w<500?17500:24500),6000,24500);
  drawAirChart(c,{w,h,p:s.point,fromName:s.loop?'复飞':plan.from.name,toName:plan.to.name,
    route:points,focusM:range,radiusM:160});
  drawJet(c,{x:w/2,y:h/2,heading:s.heading,scale:clamp(Math.min(w,h)/1360,.10,.30),shadow:3});
  type(c,'北 ↑',w-12,18,12,ivory,'right',58);
}
function title(c,w,h,{plan,model:s,guidance:g,camera,running}){
  const size=w<480||h<26?11:14,gap=w<500?7:14;
  const mode=running?['驾驶舱','航图','尾随'][camera]:simFinished(s)?'复盘':s.frame?'暂停':'准备';
  const route=plan.service+(w>=490?' · '+plan.to.name:'');
  const phase=phases[s.phase]??'模拟驾驶';
  const current=g.phase==='approach'?distanceText(g.remainingM):'航向 '+heading(g.bearing);
  box(c,storm,0,0,w,h);dot(c,jade,gap+2,h/2,2.7);
  type(c,'模拟 / '+mode,gap+10,h/2,size,jade,'left',w*.26);
  type(c,route,w*.295,h/2,size,ivory,'left',w*.28);
  type(c,phase,w*.665,h/2,size,gold,'center',w*.18);
  type(c,current,w-gap,h/2,size,ivory,'right',w*.23-gap);
}
function footer(c,w,h,{model:s}){
  const small=w<470,fs=small?10:12;
  const left=small?5:12,y=h/2;
  box(c,'#102b32',0,0,w,h);
  type(c,'推力 '+Math.round(s.thrust*100)+'%',left,y,fs,ivory,'left',w*.18);
  const gauge=w*.105,start=w*.165;
  box(c,'#40616b',start,y-3,gauge,6,3);
  if(s.thrust>0)box(c,gold,start,y-3,gauge*s.thrust,6,3);
  const marker=start+gauge*s.throttle;
  line(c,ivory,1,marker,y-5,marker,y+5);
  type(c,s.gear===1?'放轮':s.gear===0?'收轮':'过渡',w*.34,y,fs,
    s.gear===1?jade:s.gear===0?ivory:gold,'center',w*.1);
  if(!small)type(c,Math.floor(s.fuelKg)+' kg',w*.46,y,fs,mist,'center',w*.12);
  const startX=w*(small ? .402 : .54),dx=(w-startX-left)/4;
  for(const [i,[name,mask]] of [['航向',1],['俯仰',2],['推力',4],['机轮',8]].entries()){
    const active=!!(s.aid&mask);
    const x=startX+i*dx;
    box(c,active?'#244b49':'#574532',x+1,3,dx-3,h-6,4);
    type(c,name+(active?'辅':'手'),x+dx/2,y,fs,active?jade:gold,'center',dx-6);
  }
}
function instruments(c,w,h,{model:s,guidance:g,camera}){
  if(h<58)return;
  const narrow=w<500||h<190,fs=narrow?10:12;
  const top=narrow?5:11,y=top+(narrow?10:13);
  if(camera!==1){
    const row=narrow?20:25,span=Math.min(w*.59,335),x=(w-span)/2;
    box(c,'#103441bf',x,top,span,row,7);
    const delta=g.crossM;
    const high=g.highM;
    const fields=s.status==='flight'?
      ['目标 '+airspeed(g.speedMps),'横偏 '+signed(delta)+' m','高差 '+signed(high)+' m']:
      [s.status==='landing'?'减速至停稳':'抬轮 '+airspeed(jet.rotate),'航向 '+heading(g.heading)];
    for(const [i,label] of fields.entries()){
      const dx=span/fields.length;
      type(c,label,x+dx*(.5+i),y,fs,i===0?gold:ivory,'center',dx-5);
    }
  }
  if(camera===0&&h>=90)return;
  const labels=[airspeed(s.speedMps),heading(s.heading),Math.round(s.elevationM)+' m',signed(s.verticalMps,1)+' m/s'];
  const band=narrow?23:31,bottom=h-band;
  box(c,'#092936cf',0,bottom,w,band);
  for(const [i,label] of labels.entries())type(c,label,(i+.5)*w/4,bottom+band/2,
    fs+1,i===0?gold:ivory,'center',w/4-6);
}

function panel(c,w,h,{model:s,plan},exercise){
  const result=simFinished(s),land=s.status==='landed';
  const final=exercise==='final',pause=s.frame&&!result;
  const target=land?plan.to:plan.from,narrow=w<475||h<210;
  const heading=land?'着陆完成':s.status==='aborted'?'已中止起飞':
    result?reasons[s.reason]??'教练已接管':pause?'操纵已暂停':final?'短进近练习':'全程驾驶';
  const width=Math.min(w-20,490),left=(w-width)/2;
  const v=clamp(h*.57,Math.min(105,h-6),narrow?158:192),top=(h-v)/2;
  const fs=narrow?12:15;
  if(h<91){
    box(c,'#12333ce8',left,h/2-14,width,28,8);
    type(c,heading,w/2,h/2,fs,ivory,'center',width-10);return;
  }
  box(c,'#102f39ef',left,top,width,v,14);
  const accent=result&&!land?peach:jade;
  box(c,accent,left+10,top+v*.17-3,6,6,2);
  type(c,heading,left+23,top+v*.17,fs+3,accent,'left',width*.56);
  const badge=land?'RWY '+target.designator:result?'模拟复盘':plan.service+' · '+plan.to.name;
  type(c,badge,left+width-12,top+v*.17,fs-1,ivory,'right',width*.37);
  line(c,'#668389',1,left+10,top+v*.32,left+width-10,top+v*.32);
  const labels=land?['接地空速','落地下降率','偏离中线']:
    result||pause?['航程','最高标高','操纵时长']:final?
      ['目标空速','进近方向','起落架']:['跑道长度','起飞空速','起落架'];
  const time=Math.floor(s.frame/10);
  const values=land?[airspeed(s.touchdown.speedMps),s.touchdown.sinkMps.toFixed(2)+' m/s',
    Math.abs(s.touchdown.rightM).toFixed(2)+' m']:result||pause?
    [distanceText(s.distanceM),Math.round(s.topM)+' m',Math.floor(time/60)+'′'+time%60+'″']:
    final?[airspeed(jet.touch),plan.to.designator,'已放下']:[plan.from.lengthM+' m',airspeed(jet.rotate),'已放下'];
  const span=(width-20)/3;
  for(const [i,label] of labels.entries()){
    const x=left+10+span*(.5+i);
    type(c,label,x,top+v*.455,fs-2,mist,'center',span-5);
    type(c,values[i],x,top+v*.635,fs+1,ivory,'center',span-3);
  }
  const controls=narrow?'按住按钮操纵，辅助可随时接管':'方向键操纵 · E/Q 推力 · G 起落架 · B 刹车 · H 辅助';
  const text=land?'跑道余量 '+Math.floor(target.lengthM/2-runwayRelative(target,s).along)+
    ' 米 · 复飞 '+s.goArounds+' 次':result?'本次模拟停止，机组和旅客不受影响。':controls;
  type(c,text,w/2,top+v*.86,fs-1,gold,'center',width-18,false);
}
function stage(c,w,h,flight,exercise){
  const {camera,guidance:g,model:s,plan,running}=flight;
  const field=g.remainingM<plan.airborneM/2||s.loop?plan.to:plan.from;
  const aircraft={...s,airborne:s.status==='flight'};
  const overlay=p=>pathCue(c,flight,p);
  const options={w,h,field,plane:aircraft,role:'captain',overlay};
  if(camera===1)chart(c,w,h,flight);
  else if(camera===2||h<90)drawChase(c,options);
  else drawCockpit(c,options);
  if(running)instruments(c,w,h,flight);
  else panel(c,w,h,flight,exercise);
}

export function drawSimulator(c,frame){
  const {itinerary:t,width:w,height}=frame;
  const top=clamp(frame.topInset??0,0,height*.32);
  const base=clamp(frame.bottomInset??0,0,height*.46);
  const h=Math.max(1,height-top-base);
  c.save();
  try{
    c.lineJoin='round';c.lineCap='round';c.setLineDash([]);
    box(c,storm,0,0,w,height);c.translate(0,top);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    if(w<60||h<22)return true;
    if(t.stage==='sim-menu'){menu(c,w,h,frame);return true}
    const plan=frame.sim?.plan??airFlight(t.service,t.from);
    const flight=frame.sim??{plan,model:t.model,guidance:simGuide(plan,t.model),camera:0,running:false};
    const compact=w<460||h<215;
    const head=h<54?0:compact?23:31,foot=h<108?0:compact?23:30,inside=h-head-foot;
    if(head)title(c,w,head,flight);
    c.translate(0,head);c.save();
    try{
      c.beginPath();c.rect(0,0,w,inside);c.clip();
      stage(c,w,inside,flight,t.exercise);
    }finally{c.restore()}
    if(foot){c.translate(0,inside);footer(c,w,foot,flight)}
    return true;
  }finally{c.restore()}
}

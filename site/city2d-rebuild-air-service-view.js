import {airFlight} from './city2d-rebuild-air-jet.js';
import {segmentPieces} from './city2d-rebuild-air-course.js';
import {drawAirChart} from './city2d-rebuild-air-chart.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {drawCabin,drawApron} from './city2d-rebuild-air-crew-view.js';
import {drawCockpit} from './city2d-rebuild-air-cockpit.js';
import {drawWindow} from './city2d-rebuild-air-window.js';
import {countdown} from './city2d-rebuild-air-board.js';
import {box,type,gold,ivory,jade,mist,dot,line,clamp,distanceText} from './city2d-rebuild-air-art.js';

const names={
  queue:'排队候机',join:'前往登机梯','board-apron':'步行登机','board-stairs':'登机梯',
  'board-aisle':'进入客舱',seated:'就座待发','taxi-out':'滑出','line-up':'进入跑道',
  'takeoff-roll':'起飞加速',climb:'爬升',outbound:'离场转弯',enroute:'航路飞行',inbound:'进场转弯',
  approach:'最后进近','landing-roll':'接地',brake:'落地制动',rollout:'滑跑','turn-off':'脱离跑道',
  'taxi-in':'滑入机位','wait-exit':'停妥待离机','leave-aisle':'离开客舱','leave-stairs':'下登机梯',
  'leave-apron':'前往捷运',cart:'地面保障','guide-out':'引导滑出','clear-stand':'机位交接'
};
export const airPhase=p=>names[p.phase]??'执行航班';
const paths=new WeakMap();
function flightPath(plan){
  if(paths.has(plan))return paths.get(plan);
  const path=[];
  for(const row of plan.parts){
    if(!row.curve)path.push(row.origin);
    else for(const leg of segmentPieces(row,Math.max(1,.12/Math.abs(row.curve))))path.push(leg.from);
  }
  path.push(plan.b.stand);paths.set(plan,path);return path;
}
function chart(c,w,h,plane,plan,site){
  const fromName=plan.from.name,toName=plan.to.name;
  const range=plane.airborne?24500:8000;
  drawAirChart(c,{w,h,p:plane.point,route:flightPath(plan),fromName,toName,focusM:range});
  const scale=clamp(Math.min(w,h)/1100,.128,.34);
  drawJet(c,{x:w/2,y:h/2,heading:plane.heading,scale,shadow:5});
  if(h<110)return;
  const total=plan.lengthM,left=plane.distanceLeftM??(site===plan.to?0:total);
  const f=clamp(1-left/total,0,1),width=Math.min(w-14,480),x=(w-width)/2;
  const y=h-27,at=x+width*.05,span=width*.9;
  box(c,'#0c303fed',x,y-19,width,39,8);
  type(c,fromName,at,y-6,11,ivory,'left',span*.34);
  type(c,'余 '+distanceText(left),x+width*.5,y-6,11,gold,'center',span*.31);
  type(c,toName,at+span,y-6,11,ivory,'right',span*.34);
  line(c,'#558582',3,at,y+8,at+span,y+8);line(c,jade,3,at,y+8,at+span*f,y+8);
  dot(c,ivory,at,y+8,2.5);dot(c,ivory,at+span,y+8,2.5);dot(c,gold,at+span*f,y+8,4.5);
}
export function drawOnBoard(c,options){
  const {w,h,site,p,frame}=options;
  const {role}=frame.itinerary,{run,camera}=frame,{plane,position,id}=p.carriage;
  const flight=airFlight(run.service,run.from);
  const gate=site===flight.from?flight.a:flight.b;
  const data={...options,gate,plane,position};
  if(role==='ground')return drawApron(c,data);
  if(camera==='map')return chart(c,w,h,plane,flight,site);
  if(['queue','join','board-apron','board-stairs','leave-stairs','leave-apron'].includes(p.phase)){
    return drawApron(c,data);
  }
  const inAisle=p.phase==='board-aisle'||p.phase==='leave-aisle';
  if(!inAisle&&!role&&camera==='window')return drawWindow(c,{w,h,plane,site,id});
  if(!inAisle&&(role==='captain'||role==='first-officer')){
    const adjusted={distanceM:site===flight.from?0:flight.lengthM,verticalMps:0,...plane};
    return drawCockpit(c,{w,h,plane:adjusted,role,field:site,trim:null});
  }
  const watch=frame.duty?.active?frame.duty.attention:undefined;
  drawCabin(c,{...data,seat:id,attention:watch});
}
export function serviceFooter(c,w,h,p,frame){
  const small=w<500||h<24;
  const {duty:d,run,nowMs}=frame;
  const fs=small?10:12;
  const place=airPhase(p);
  if(d){
    const state=d.active?'操作还剩 ':d.finished?'':'下一项 ';
    const t=d.refreshMs?state+countdown(d.refreshMs-nowMs):d.passed?'操作已完成':'已接替';
    const color=d.skipped?'#ffb098':d.active?gold:jade;
    const score=d.accepted+' / '+d.total+(d.skipped?' · 接替 '+d.skipped:'');
    dot(c,color,10,h/2,3);
    type(c,place,20,h/2,fs,ivory,'left',w*.26);
    type(c,t,w*.485,h/2,fs,d.active?gold:mist,'center',w*.39);
    type(c,score,w-10,h/2,fs,color,'right',w*.28);
  }else{
    const {plane,phaseLeftMs}=p.carriage;
    const t=nowMs<run.departMs?'距离位 '+countdown(run.departMs-nowMs):
      nowMs<run.arriveMs?'距到达 '+countdown(run.arriveMs-nowMs):'离机 '+countdown(phaseLeftMs);
    dot(c,jade,10,h/2,3);
    type(c,place,20,h/2,fs,ivory,'left',w*.26);
    const info=plane.speedMps>0?Math.round(plane.speedMps*3.6)+' 公里/时':'机位停稳';
    const altitude=!small&&plane.airborne?' · '+Math.round(plane.elevationM)+' 米':'';
    type(c,info+altitude,w*.445,h/2,fs,mist,'center',w*.36);
    type(c,t,w-10,h/2,fs,gold,'right',w*.34);
  }
}

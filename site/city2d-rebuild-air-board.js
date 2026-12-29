// Relative motion-clock times. There is no wall-clock or guessed launch
// time on a service board. The offer is always the owner's latest reply.
import {airAirport,airGate} from './city2d-rebuild-air-airport.js';
import {airConnection} from './city2d-rebuild-air-connection.js';
import {dutyClose} from './city2d-rebuild-air-dispatch.js';
import {wageText} from './city2d-rebuild-air-career.js';
import {airLocality} from './city2d-rebuild-air-place.js';
import {jetSeat} from './city2d-rebuild-air-plane.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {ink,ivory,gold,jade,pine,mist,type,dot,box,clamp,fade,poly,line} from './city2d-rebuild-air-art.js';

const name=id=>airAirport(id).name.replace(/机场$/,'');
const clocks=new WeakMap();
const pad=n=>String(n).padStart(2,'0');
export function countdown(ms){
  const t=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(t/60);
  return (m>=60?Math.floor(m/60)+':':'')+pad(m%60)+':'+pad(t%60);
}
export function fareLabel(q){
  return q?.payable?q.free?'核准免付':q.amount+' 联邦币':'等待票务核验';
}
export function gateTimer(frame){
  const {pose,run,nowMs,itinerary}=frame;
  const end=itinerary.role?dutyClose(run):run.boardCloseMs;
  if(pose.phase==='wait-gate')return ['距开放办理',run.boardOpenMs-nowMs];
  if(pose.phase==='gate-open')return [itinerary.role?'距签入截止':'距登机截止',end-nowMs];
  return ['已停止办理',0];
}
// If a traveller waits at the desk, a later train may have become the
// first reachable one. Forecast it locally, then let the owner revalidate.
export function liveConnection(connection,nowMs){
  if(!connection)return null;
  const cached=clocks.get(connection)??connection,t=cached.transfer;
  if(nowMs<t.startMs||nowMs>t.startMs+t.waitMs){
    const next=airConnection(connection.run.runId,nowMs,connection.duty);
    if(next){clocks.set(connection,next);return next}
  }
  return cached;
}
function strip(c,w,h){
  box(c,fade(c,0,0,w,h,'#214c53','#12373d','#123138'),0,0,w,h);
  for(let x=-90;x<w+h;x+=68)line(c,'#81b4a00f',1.1,x,0,x-h*.55,h);
}
export function drawDepartures(c,{w,h,frame,offset}){
  const {departures:items=[],nowMs}=frame,count=items.length;
  strip(c,w,h);
  if(!count){
    type(c,'暂无可接续的出港航班',w/2,h*.5,14,mist,'center',w-20);return;
  }
  const width=Math.min(835,w-12),left=(w-width)/2;
  const small=width<485||h<190,head=h<110?16:small?24:34;
  const foot=h<140?0:small?32:44;
  const room=Math.max(1,h-head-foot),rowH=small?30:40;
  const n=Math.max(1,Math.min(count,Math.floor(room/rowH)));
  const row=clamp(room/n,20,small?43:54);
  const picked=Math.max(0,items.findIndex(t=>t.run.runId===frame.selectedRun));
  const first=clamp(picked-Math.floor(n/2),0,count-n);
  const sizes=small?[.19,.31,.13,.18,.19]:[.15,.33,.11,.21,.20];
  const cells=(j,words,colors,bg=null,sz=12)=>{
    let start=left;
    const y=j===-1?0:head+row*j,dy=j===-1?head:row;
    if(bg)box(c,bg,start,y+1,width,Math.max(1,dy-3),5);
    for(const [i,word] of words.entries()){
      const span=width*sizes[i];
      type(c,word,start+span/2,y+dy/2,sz,colors[i]??colors[0],'center',span-6);
      if(j>=0&&i!==4)line(c,'#52897e42',1,start+span,y+6,start+span,y+dy-6);
      start+=span;
    }
  };
  cells(-1,['航班','目的地','机位',small?'出发余时':'最迟出发余时','距离位'],[mist],null,small?10:12);
  for(let i=0;i<n;i++){
    const rowData=items[first+i],{run,gate,latestDeskMs}=rowData;
    const selected=first+i===picked;
    const urgent=latestDeskMs-nowMs<45000;
    const tint=selected?ink:ivory,bg=selected?'#ffd478':i%2?'#204348':'#274e53';
    const label=small?name(run.to):airAirport(run.to).name;
    const colors=[tint,tint,selected?pine:jade,urgent?(selected?'#9b341f':'#ffad7b'):tint,tint];
    cells(i,[run.service,label,'G'+gate,countdown(latestDeskMs-nowMs),
      countdown(run.departMs-nowMs)],colors,bg,small?11:14);
    const y=head+row*i;
    if(selected)poly(c,'#a4621f',left+2,y+row/2-4,left+8,y+row/2,left+2,y+row/2+4);
    frame.rows?.push({runId:run.runId,x:left,y:y+offset,w:width,h:row});
  }
  if(foot){
    const y=h-foot*.5,t=items[picked];
    type(c,picked+1+' / '+count,left+8,y,small?10:12,mist,'left',width*.16);
    type(c,'距可接末班 '+countdown(t.lastTrainMs-nowMs),left+width*.39,y,small?10:13,gold,'center',width*.38);
    type(c,'距办理截止 '+countdown(t.closeMs-nowMs),left+width-9,y,small?10:13,mist,'right',width*.4);
  }
}

function route(c,x,y,width,height,run,small){
  const cx=x+width*.5,cy=y+height*.5,mid=width*.33;
  const h=height>48;
  box(c,'#edf2e3',x,y,width,height,9);
  for(const [id,side] of [[run.from,-1],[run.to,1]]){
    const place=airAirport(id),u=cx+side*mid;
    type(c,name(id),u,cy-(h?9:0),small?14:19,ink,'center',width*.32-4);
    if(h)type(c,airLocality(place),u,cy+11,small?10:12,pine,'center',width*.32-4,false);
  }
  const l=width*.14;
  const traceY=cy+(h?3:0);
  line(c,'#7caa98',1.2,cx-l,traceY,cx+l,traceY);
  for(const s of [-1,1])dot(c,pine,cx+s*l,traceY,3.3);
  poly(c,pine,cx-5,traceY-7,cx+8,traceY,cx-5,traceY+7,cx-2,traceY);
  if(h)type(c,run.service,cx,cy-10,small?10:13,pine,'center',width*.22);
  if(height>=75)type(c,Math.round(run.km)+' 公里',cx,cy+21,11,pine,'center',width*.26);
}
function facts(c,x,y,w,h,items,small){
  const n=items.length,step=Math.max(1,Math.min(h/n,small?48:55));
  const band=Math.min(w*.40,small?126:160),pad=small?9:14;
  const fs=step<20?10:small?12:14;
  for(const [i,[label,value,emphasis]] of items.entries()){
    const top=y+step*i;
    if(step>7)box(c,emphasis?'#41685e':i%2?'#20474b':'#274e53',x,top+1,w,step-2,5);
    type(c,label,x+pad,top+step/2,fs-1,emphasis?ivory:mist,'left',band-pad-4);
    type(c,value,x+w-pad,top+step/2,fs,emphasis?gold:ivory,'right',w-band-pad);
  }
}
function ticket(c,w,h,frame,items,showSeat){
  const width=Math.min(w-16,760),x=(w-width)/2,small=w<500||h<195;
  const run=frame.run??frame.connection.run;
  strip(c,w,h);
  const head=h<126?0:clamp(h*.23,small?32:46,small?64:80);
  const seat=showSeat&&h>=255?clamp(h*.28,66,135):0;
  const count=Math.max(1,Math.min(items.length,Math.floor((h-head-seat-10)/(small?18:24))));
  const size=Math.min(h-head-seat-8,(small?48:55)*count);
  const start=Math.max(2,(h-head-seat-size-8)/2);
  if(head)route(c,x,start,width,head-4,run,small);
  if(seat){
    const u=x+width/2;
    c.save();c.beginPath();c.rect(x,start+head,width,seat-4);c.clip();
    const seatKey=frame.itinerary.role??frame.checkin?.seat;
    drawJet(c,{x:u,y:start+head+seat*.5-2,scale:Math.min(width/206,seat/48),
      cutaway:true,selected:seatKey,shadow:4});
    c.restore();
  }
  facts(c,x,start+head+seat,width,Math.max(1,size),items.slice(0,count),small);
}
export function drawConnection(c,{w,h,frame}){
  const {nowMs,quote,itinerary:q}=frame;
  const data=liveConnection(frame.connection,nowMs);
  const {run,latestDeskMs,lastTrainMs,closeMs,transfer:t,gate}=data;
  const t0=data.canReach?countdown(latestDeskMs-nowMs):'请重选航班';
  const trip=t.endMs-nowMs;
  const status=roleOrFare(frame,quote);
  const items=[
    ['最迟出发还剩',t0,true],
    ['捷运至 G'+gate,'共 '+countdown(trip)+' · '+countdown(t.departMs-nowMs)+' 后发车'],
    [status[0],status[1],true],
    ['距办理截止',countdown(closeMs-nowMs)],
    ['距飞机离位',countdown(run.departMs-nowMs)],
    ['距可接末班',countdown(lastTrainMs-nowMs)],
    ['飞行全程',countdown(run.arriveMs-run.departMs)+' · '+Math.round(run.km)+' 公里']
  ];
  if(q.role==='ground')items[6]=['机位交接','完成后回原航站楼'];
  ticket(c,w,h,frame,items,false);
}
function roleOrFare(frame,quote){
  const role=frame.itinerary.role;
  const current=frame.staff?.current;
  return role?['轮值岗位',frame.crew[role].label+' · '+(current?wageText(current.role===role?current.wage:null):'隔离试岗')]:
    ['参考票价',fareLabel(quote)];
}
export function drawGate(c,{w,h,frame}){
  const {itinerary:q,run,nowMs,checkin}=frame;
  const gate=airGate(run.from,run.service);
  const [label,t]=gateTimer(frame);
  const who=q.role?frame.crew[q.role].label:checkin?.seat?jetSeat(checkin.seat).label:'待核验';
  const selected=q.role?'轮值岗位':'乘客座位';
  const seat=!!(checkin?.seat||q.role&&q.role!=='ground');
  const charge=q.role?['签入状态',checkin?.available?'可签入':'待确认']:
    ['本次票价',fareLabel(checkin?.fare),true];
  const offer=frame.staff?.current;
  const tail=q.role?['合同费率',offer?wageText(offer.role===q.role?offer.wage:null):'隔离试岗，不计薪',true]:
    ['剩余座位',Number.isInteger(checkin?.remaining)?checkin.remaining+' / '+run.capacity:'待核验'];
  const items=[[label,t?countdown(t):'已截止',true],[selected,'G'+gate.code+' · '+who],charge,
    tail,['距飞机离位',countdown(run.departMs-nowMs)]];
  if(checkin?.fare?.notice)items.push(['票务说明',checkin.fare.notice]);
  ticket(c,w,h,frame,items,seat);
}

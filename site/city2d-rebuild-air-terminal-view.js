import {airAirport} from './city2d-rebuild-air-airport.js';
import {airFlight} from './city2d-rebuild-air-jet.js';
import {drawSimulator} from './city2d-rebuild-air-sim-view.js';
import {drawCareer} from './city2d-rebuild-air-career.js';
import {drawDepartures,drawConnection,drawGate,countdown} from './city2d-rebuild-air-board.js';
import {drawTransfer,transferTitle} from './city2d-rebuild-air-shuttle-view.js';
import {drawOnBoard,airPhase,serviceFooter,drawDutySheet} from './city2d-rebuild-air-service-view.js';
import {drawHall,drawDesk} from './city2d-rebuild-air-hall.js';
import {drawApron,drawCabin} from './city2d-rebuild-air-crew-view.js';
import {drawCockpit} from './city2d-rebuild-air-cockpit.js';
import {ink,ivory,gold,jade,storm,mist,box,line,dot,clamp,type,timeText} from './city2d-rebuild-air-art.js';

function trainer(c,w,h,frame){
  const {pose:p,itinerary:q,lesson}=frame;
  const plan=airFlight(q.service,q.from),{aircraft:plane,position,siteId}=p.trainer;
  const site=airAirport(siteId),gate=site===plan.from?plan.a:plan.b;
  const {role}=q;
  if(role==='ground')return drawApron(c,{w,h,site,gate,plane,position,frame});
  if(role==='cabin')return drawCabin(c,{w,h,site,gate,plane,position,frame,seat:role,attention:lesson?.attention});
  const trim=role==='captain'&&['align','stable'].includes(q.node)?q.trim:null;
  drawCockpit(c,{w,h,field:site,plane,role,trim});
}

function heading(p,site,frame){
  if(p.stage==='trainer'){
    const {lesson,itinerary:q}=frame,plan=airFlight(q.service,q.from);
    return ['原地模拟 · '+lesson.label,lesson.title,
      q.role==='ground'?plan.from.name:plan.from.name+' → '+plan.to.name];
  }
  const {run,crew,itinerary:q}=frame;
  const role=q.role?crew[q.role].label:null;
  if(frame.dutySheet&&frame.dutyPlan?.length){
    const name=run?.service??frame.connection?.run.service;
    return [name+' · '+role,frame.duty?'值勤表':'值勤预览',frame.duty?'按当前航班计时':'预览 · 到登机口签入后生效'];
  }
  if(p.stage==='jobs')return ['航空人事','岗位与考勤',site.name];
  if(p.stage==='contract')return ['航空人事',frame.proposal?.action==='leave'?'离职复核':'签约复核',site.name];
  if(p.stage==='departures')return [role?role+'排班':'出港航班',site.name,'按飞机离位时间排序'];
  if(p.stage==='selection')return [frame.connection.run.service,airAirport(frame.connection.run.to).name+
    ' · '+(role?role+'值勤':'航班与接驳'),'捷运后预留 15 秒办理'];
  if(p.transfer)return ['机场换乘',transferTitle(p),site.name+' · G'+p.transfer.gate];
  if(p.stage==='gate')return [run.service,airAirport(run.to).name+' · '+(role?role+'签入':'登机口'),site.name];
  if(p.stage==='aboard'){
    const flight=airFlight(run.service,run.from);
    const where=q.role==='ground'?flight.from.name:flight.from.name+' → '+flight.to.name;
    return [run.service+(role?' · '+role:''),frame.duty?.title??airPhase(p),where];
  }
  if(p.stage==='desk')return ['机场服务台',site.name,frame.commercial?'客运已核准':'客运待核准'];
  return ['航站楼',site.name,p.stage==='entry'?'前往服务台':'地面出口'];
}
function header(c,w,h,frame,site,p){
  const [label,title,detail]=heading(p,site,frame);
  const compact=w<540||h<34,pad=compact?5:11;
  box(c,'#102e35',0,0,w,h);
  const tag=Math.min(Math.max(50,label.length*(compact?10.5:12)+16),w*.44);
  box(c,p.stage==='trainer'?'#ffcf72':'#8edfc4',pad,4,tag,h-8,6);
  type(c,label,pad+tag/2,h/2,compact?10:12,ink,'center',tag-8);
  const tail=compact?0:Math.min(w*.45,detail.length*13+14),x=pad*2+tag+6;
  type(c,title,x,h/2,compact?12:15,ivory,'left',w-x-tail-pad);
  if(tail)type(c,detail,w-pad,h/2,12,mist,'right',tail);
  line(c,'#6ebcaa77',1,0,h-.5,w,h-.5);
}
function footer(c,w,h,p,frame){
  const compact=w<540||h<24;
  box(c,'#102e35',0,0,w,h);
  if(p.stage==='aboard')return serviceFooter(c,w,h,p,frame);
  if(p.transfer){
    const text=p.transfer.reverse?'前往航站楼':'前往 G'+p.transfer.gate;
    type(c,text,10,h/2,compact?10:12,mist,'left',w*.38);
    type(c,'余 '+countdown(p.remainingMs),w-10,h/2,compact?10:12,ivory,'right',w*.27);
    const length=w*.33,x=w*.35,f=clamp(1-p.remainingMs/p.transfer.durationMs,0,1);
    line(c,'#527672',4,x,h/2,x+length,h/2);
    line(c,jade,4,x,h/2,x+length*f,h/2);dot(c,gold,x+length*f,h/2,3.3);
    return;
  }
  const practice=p.stage==='trainer';
  const text=practice?frame.itinerary.outcome==='passed'?'训练完成 · 等待登记':
    frame.itinerary.outcome==='failed'?'考核未通过':p.remainingMs?'演示中 · '+timeText(p.remainingMs):'模拟暂停 · 等待操作':
    p.remainingMs?'步行 · '+timeText(p.remainingMs):'已到达';
  const color=practice&&frame.itinerary.outcome==='failed'?'#ffb69a':p.remainingMs?jade:gold;
  dot(c,color,11,h*.48,3);
  type(c,text,21,h/2,compact?10:12,ivory,'left',w*.65);
  if(practice){
    const n=frame.lesson.errors;
    type(c,'失误 '+n+' / 3',w-10,h/2,compact?10:12,n?'#ffc99d':mist,'right',w*.28);
    if(w>480&&frame.itinerary.preview.durationMs){
      const f=clamp(1-p.remainingMs/frame.itinerary.preview.durationMs,0,1);
      const width=Math.min(185,w*.3);
      box(c,'#395662',(w-width)/2,h/2-2,width,4,2);
      if(f>0)box(c,color,(w-width)/2,h/2-2,width*f,4,2);
    }
  }
}
export function drawAirportView(c,frame){
  const {pose:p,width:w,height}=frame;
  if(!p||p.kind!=='air'||![w,height,frame.nowMs].every(Number.isFinite)||w<8||height<8)return false;
  const site=airAirport(p.siteId);
  if(!site)return false;
  if(p.stage==='sim-menu'||p.stage==='sim')return drawSimulator(c,frame);
  const top=clamp(frame.topInset??0,0,height*.30),below=clamp(frame.bottomInset??0,0,height*.42);
  const h=height-top-below,hh=h<140?20:h<250||w<480?27:36;
  const plain=['desk','jobs','contract','departures','selection','gate'].includes(p.stage);
  const foot=plain||h<(p.stage==='aboard'?76:130)?0:h<280?20:27;
  const inner=Math.max(1,h-hh-foot);
  c.save();
  try{
    c.lineJoin='round';c.lineCap='round';c.globalAlpha=1;c.setLineDash([]);
    box(c,storm,0,0,w,height);
    c.translate(0,top);
    header(c,w,hh,frame,site,p);
    c.translate(0,hh);
    c.save();
    try{
      c.beginPath();c.rect(0,0,w,inner);c.clip();
      const options={w,h:inner,site,p,frame,offset:top+hh};
      if(frame.dutySheet&&frame.dutyPlan?.length)drawDutySheet(c,options);
      else if(p.stage==='desk')drawDesk(c,options);
      else if(p.stage==='trainer')trainer(c,w,inner,frame);
      else if(['jobs','contract'].includes(p.stage))drawCareer(c,options);
      else if(p.stage==='departures')drawDepartures(c,options);
      else if(p.stage==='selection')drawConnection(c,options);
      else if(p.stage==='gate')drawGate(c,options);
      else if(p.transfer)drawTransfer(c,options);
      else if(p.stage==='aboard')drawOnBoard(c,options);
      else drawHall(c,options);
    }finally{c.restore()}
    if(foot){c.translate(0,inner);footer(c,w,foot,p,frame)}
    return true;
  }finally{c.restore()}
}

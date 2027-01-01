// The signed record retains only the ordered input history and server
// marks. Replaying it from the pinned aircraft is also the lesson validator.
// No credential, time, answer or grade can be supplied by a browser.
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airAirport,airDestination} from '../../../../site/city2d-rebuild-air-airport.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {practiceTrim,projectPractice} from '../../../../site/city2d-rebuild-air-practice.js';
import {airQualifications,airRoles,crewProgress,mayServe} from './crew.mjs';
import {requireAir as check,whole,reasonText} from './guard.mjs';
import {exercise} from './training-tasks.mjs';

const unavailable='record-unavailable';
const maxCommands=96;
const variantAt=(site,role,count)=>(site.city+airRoles.indexOf(role)+count)%8;
const allowed=(record,role)=>airRoles.includes(role)&&
  (role!=='captain'||mayServe(record,'first-officer'));
const stop={id:'stop-training',label:'退出模拟'};
function traineeRoute(site){
  const legs=site.doors.map(({service})=>{
    const to=airAirport(airDestination(service,site.id));
    return {service,metres:airGap(site.center,to.center)};
  });
  return legs.sort((a,b)=>a.metres-b.metres)[0].service;
}

export function startTraining(record,site,role,nowMs){
  check(allowed(record,role),'needs-first-officer');
  const variant=variantAt(site,role,airQualifications(record)[role].lessons);
  return {kind:'air',stage:'trainer',from:site.id,service:traineeRoute(site),
    role,at:nowMs,variant,events:[]};
}

function initial(trip,record){
  const {from,role,service,variant,at,events}=trip;
  const site=airAirport(from),plan=airFlight(service,from);
  check(allowed(record,role)&&site&&plan&&service===traineeRoute(site)&&whole(at)&&
    variant===variantAt(site,role,airQualifications(record)[role].lessons)&&
    Array.isArray(events)&&events.length<=maxCommands,unavailable);
  return {role,variant,plan,at,trim:practiceTrim(variant),node:'start',spot:'door',
    rejected:false,errors:0,count:0,feedback:null,outcome:null};
}

function apply(q,t,id,nowMs){
  const button=t.buttons.find(b=>b.id===id);
  check(button&&nowMs>=q.at+t.preview.durationMs,unavailable);
  q.count++;q.feedback=null;
  if(!button.target){
    q.errors++;q.feedback=button.reason;
    if(q.errors>=3)q.outcome='failed';
  }else if(button.target==='adjust'){
    if(id==='jet-left')q.trim.steer-=2;
    if(id==='jet-right')q.trim.steer+=2;
    if(id==='jet-raise')q.trim.pitch+=2;
    if(id==='jet-lower')q.trim.pitch-=2;
  }else if(button.target==='passed'){
    q.outcome='passed';
  }else{
    if(button.target==='configure')q.trim=practiceTrim(q.variant);
    if(button.target==='reject')q.rejected=true;
    if(button.target==='inspect'){
      q.prior=q.spot;q.spot='row'+id.slice(-1);
    }
    q.node=button.target;q.at=nowMs;
  }
  if(q.count>=maxCommands&&!q.outcome)q.outcome='failed';
}

function replay(trip,record,nowMs){
  const q=initial(trip,record);
  let t=exercise(q),last=trip.at;
  for(const event of trip.events){
    check(Array.isArray(event)&&event.length===2&&typeof event[0]==='string'&&
      whole(event[1])&&event[1]>=last&&event[1]<=nowMs&&!q.outcome,unavailable);
    const [id,when]=event;
    apply(q,t,id,when);
    if(!q.outcome)t=exercise(q);
    check(!!t,unavailable);last=when;
  }
  return {q,t};
}
export function trainingBoard(context,record,blocked){
  const {trip}=record,{nowMs}=context;
  check(trip.events?.every(e=>Array.isArray(e)&&e[1]<=record.anchor.motionMs),unavailable);
  const {q,t}=replay(trip,record,nowMs);
  const itinerary={kind:'air',stage:'trainer',node:q.node,from:trip.from,role:trip.role,
    service:trip.service,at:q.at,preview:t.preview,trim:{...q.trim},outcome:q.outcome};
  const pose=projectPractice(itinerary,nowMs);
  const ready=!pose.remainingMs;
  const actions=[];
  if(!blocked&&ready){
    if(q.outcome==='passed')actions.push({id:'finish-training',label:'登记训练通过'});
    else if(q.outcome==='failed')actions.push({id:'retry-training',label:'重新练习'});
    else for(const {id,label} of t.buttons)actions.push({id,label});
  }
  actions.push(stop);
  const role=airQualifications(record)[q.role];
  const title=q.outcome==='passed'?'实操通过':q.outcome==='failed'?'请重新练习':t.title;
  const feedback=q.outcome==='passed'?'本次模拟已完成，登记后可按班次申请值勤。':
    q.outcome==='failed'?'教练已结束本次考核。未登记新资格。':q.feedback;
  const lesson={title,prompt:t.prompt,feedback,errors:q.errors,role:q.role,label:role.label,exercise:q.count+1};
  if(q.role==='cabin'&&['call','inspect'].includes(q.node))lesson.attention=q.variant%8+1;
  const notice=blocked?reasonText[blocked]:feedback??t.prompt;
  return {pose,itinerary,lesson,actions,notice};
}

export function trainingAct(context,record,board,action,blocked,desk){
  const {trip}=record;
  if(action.id===stop.id)return {trip:desk};
  check(!blocked,blocked);
  const {q,t}=replay(trip,record,context.nowMs);
  if(action.id==='retry-training'){
    check(q.outcome==='failed','invalid-action');
    return {trip:startTraining(record,airAirport(trip.from),trip.role,context.nowMs)};
  }
  if(action.id==='finish-training'){
    check(q.outcome==='passed','invalid-action');
    const crew=record.log.crew??crewProgress(),row=crew[trip.role];
    check(whole(row.lessons+1),unavailable);
    const next={...crew,[trip.role]:{...row,lessons:row.lessons+1}};
    return {trip:desk,log:{...record.log,crew:next}};
  }
  check(!q.outcome&&board.actions.some(a=>a.id===action.id),'invalid-action');
  apply(q,t,action.id,context.nowMs);
  return {trip:{...trip,events:[...trip.events,[action.id,context.nowMs]]}};
}

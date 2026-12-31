// #1569 • Exact World 1161 Worker build input. No network or game startup.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const base='a99fafc8fabee8511a3e5e9d15242c80abf4400a88ae79eb908bbb7da084cd47';
const owner='3c90b586d3c3c0fb4bcb765e34128363857380d37da7f791382491e364313277';

// Inside createCareerPresenceEvidence. Only the original validate/startFence
// path can issue a proof. A retry remembers the continuous on-foot observation
// and the original world, person, employer and role via the existing scope.
const resume=` async function recheckStart(actor,person,row,clock,ticket){
  const now=Date.now(),m=paired(row,row?.careerMark,now),p=phase(clock);
  if(!m||!p||row.vehicle!==0||m.phase.protocol!==p.protocol||
   m.phase.revision!==p.revision||m.phase.rate!==p.rate)return null;
  if(ticket&&(now<ticket.seen||now-ticket.firstSeen>=5000||m.scope!==ticket.scope||
   m.seen<ticket.seen||m.worldAt<ticket.worldAt||row.room!==ticket.room||
   m.startWorld!==ticket.startWorld||p.revision!==ticket.revision||
   p.protocol!==ticket.protocol||p.rate!==ticket.rate||
   clock.worldMs<ticket.clockWorld||
   (p.motionMs!==null&&(m.phase.motionMs<ticket.motionMs||p.motionMs<ticket.clockMotion))||
   (m.seen===ticket.seen&&(m.row!==ticket.row||m.worldAt!==ticket.worldAt||m.phase.motionMs!==ticket.motionMs))))return null;
  if(row._careerEvidence)return ticket&&proofs.has(row._careerEvidence)&&
   row._careerEvidence.scope===ticket.scope?{ready:true}:null;
  if(m.worldAt<=clock.worldMs||m.worldAt-clock.worldMs>p.rate*5000||
   (p.motionMs!==null&&(m.phase.motionMs<p.motionMs||m.phase.motionMs-p.motionMs>5000))||
   m.scope!==await scope(actor,person,row.careerEpoch))return null;
  // Retain the initial deadline, advance the lower bounds on every retry.
  return {ready:false,ticket:{scope:m.scope,room:row.room,firstSeen:ticket?.firstSeen??m.seen,
   seen:m.seen,row:m.row,clockWorld:clock.worldMs,clockMotion:p.motionMs,
   worldAt:m.worldAt,startWorld:m.startWorld,motionMs:m.phase.motionMs,
   protocol:p.protocol,revision:p.revision,rate:p.rate}};
 }`;
const end=' return {next,validate,capture,validateAtPulse,accumulate,startRecord,startFence};';
const loop='let _casExtra=false;for(let c=0;c<9';
const after='}if(S&&(n.type==="social"||n.type==="leisure"&&n.op==="join")';
const retry=`if(e[u2]===!0&&n.type==="start"&&(_careerTicket||!S?._careerEvidence)){
 const firm=h.firms?.[h.people[t]?.firm];
 const step=S&&S.vehicle===0&&typeof S.room==="string"&&firm&&Pe(firm,S)===true
  ?await _xlCareerPresenceV1.recheckStart(t,h.people[t],S,d,_careerTicket):null;
 if(step&&!step.ready){
  if(_careerResamples>=2||c>=4)throw new d0("到岗时间尚未确认，未开始班次");
  _careerTicket=step.ticket;_careerResamples++;continue;
 }
 if(_careerTicket&&!step?.ready)throw new d0("本次到岗状态未能确认，未开始班次");
}`;
export const edits=Object.freeze([
 [end,resume+'\n'+end.replace('startFence};','startFence,recheckStart};')],
 [loop,loop.replace('false;', 'false,_careerResamples=0,_careerTicket=null;')],
 [after,'}'+retry+after.slice(1)]
].map(Object.freeze));
function apply(text,pairs){
 for(const [a,b] of pairs){
  if(text.split(a).length!==2)throw Error('career start anchor drift');
  text=text.replace(a,()=>b);
 }
 return text;
}
export function composeCareerStartClock(input){
 if(sha(input)!==base)throw Error('expected World 1161 worker.js');
 const first=input.indexOf('const _xlCareerPresenceV1=');
 if(first<0||sha(input.slice(first,input.indexOf('})(w1);',first)+7))!==owner)
  throw Error('career owner drift');
 const output=apply(input,edits);
 if(apply(output,[...edits].reverse().map(([a,b])=>[b,a]))!==input)throw Error('inverse drift');
 const candidate=sha(output);
 if(candidate!=='4e8bd2ef7ab7f71e07b6a8e30cfbf3dd5532be03c6fdf87dcf07c72cda26c55e')throw Error('candidate drift');
 return {output,base,candidate};
}

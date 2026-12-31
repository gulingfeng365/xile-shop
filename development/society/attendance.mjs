import {address,frontage,resident,shiftMs} from '../../site/city2d-jobs.js';
import {inCustody} from '../../site/city2d-law.js';
import {profile} from '../../site/city2d-reactions.js';

const second=50000;
const grace=30*second;
export function atWork(f,spot){
 if(!spot)return null;
 const key=spot.room.split(':')[0];
 if(f.sites?.some(n=>frontage(f.city,n).id===key))return true;
 // Expansions add storefronts without replacing a base employer's address.
 // Founded storefront businesses have no base unit, so only their listed
 // frontages count as a workplace.
 return !f.privateOwner&&Number.isInteger(f.sector)&&key===address(f.city,f.sector).id;
}
// Sample only contiguous, foreground heartbeats with a fresh map presence.
// An absent sample or a reconnect must never charge time since the last login.
export function attendance(w,f,spot,now){
 if(w.done)return false;
 const post=w.post;
 const here=post&&post.until>now&&spot?.room==='street'&&Math.hypot(spot.x-post.x,spot.y-post.y)<=265||atWork(f,spot);
 const dt=now-Math.max(w.checked??now,spot?.onlineSince??0);
 if(here)w.away=0;
 else if(here===false&&w.offSite&&dt>=0&&dt<=12*second)w.away=(w.away||0)+dt;
 w.checked=now;
 w.offSite=here===false;
 return w.away>grace;
}
function candidates(s,p){
 const busy=new Set(s.firms[p.firm].staff.map(id=>s.people[id]).filter(c=>c.work&&s.now-c.work.last<=12*second).map(c=>c.role));
 const indices=Array.from({length:5},(_,r)=>5*p.firm+r);
 return indices.filter(i=>{
  const n=s.npcs[i];
  return n&&i%5!==p.role&&!busy.has(i%5)&&!inCustody(n.armory?.case)&&!(n.knockedOutUntil>s.now)&&
   !(n.coverUntil>s.tick)&&(n.energy??75)>=22;
 }).map(i=>{
  const n=s.npcs[i],bond=p.friends?.[i]?.trust||0,friction=p.strain?.[i]||0;
  const score=(n.energy??75)+n.trust*.35+bond*6-friction*15-profile({id:'civic-'+i}).impulse*20;
  return {i,n,score};
 }).sort((a,b)=>b.score-a.score||a.i-b.i);
}
export function finishShift(s,p,f,job,reason,check){
 const w=p.work;
 check(w,'没有正在进行的班次');
 if(w.done){
  const earned=Math.floor((w.escrow||0)*w.elapsed/shiftMs);
  f.cash+=(w.escrow||0)-earned;
  p.work=null;
  return [earned,'提前结束 · 已完成任务，按工时入账 '+earned];
 }
 const planned=reason==='handover';
 const option=candidates(s,p)[0];
 const covered=option&&option.score>=32;
 check(!planned||covered,'同事太忙或不愿接班。可以继续工作或放弃本班');
 const type=planned?'提前交接':reason==='absent'?'擅离岗位':'放弃本班';
 let line;
 if(covered){
  const {i,n}=option,name=resident(p.firm,i%5).name;
  const link=(p.friends??={})[i]??={trust:0};
  const pressure=p.strain??={};
  pressure[i]=planned?Math.max(0,(pressure[i]||0)-1):Math.min(10,(pressure[i]||0)+1);
  const fatigue=planned?8:18;
  n.energy=(n.energy??75)-fatigue;
  n.coverUntil=s.tick+1;n.coverRole=p.role;n.coverStart=s.now;
  n.memory=planned?'提前收到了交接，要帮忙'+job.duty+'。':'临时替人补班，自己的事又得往后推。';
  n.trust=Math.max(0,n.trust-(planned?0:4));
  if(!planned)link.trust=Math.max(0,link.trust-1);
  n.activity='代班';
  line=name+'接手，体力 −'+fatigue+(planned?'':'，同事信任下降');
 }else{
  f.uncovered=(f.uncovered||0)+1;
  line='无人接手，下次生产延误';
 }
 if(!planned){
  p.absentShifts=(p.absentShifts||0)+1;
  f.reputation=Math.max(0,f.reputation-1);
 }
 p.work=null;
 p.lastShift={at:s.now,type,covered:!!covered,colleague:covered?option.i:null};
 return [0,type+' · '+line+' · 未完成任务，未领薪'];
}

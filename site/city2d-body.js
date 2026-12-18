import {profileAt} from './city2d-avatar.js';
// One real second advances the shared clock by 50,000 ms. The server
// and the renderer sample the same curve, including a lost heartbeat.
const second=50000;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
// One canonical scale for gait and exertion; the resulting fresh sprint
// distance is 1 km at fitness 10 and 3 km at peak fitness 100.
export const outdoorRunScale=80/315;
const unitsPerMetre=24,speedMinimum=.77,speedDecline=1-speedMinimum;
const ageCurve=[[6,.48],[12,.66],[18,.88],[26,1],[35,1],[50,.91],[65,.78],[80,.62],[100,.46]];
export function effectiveFitness(p,now){
 const base=clamp(Number.isFinite(p.fitness)?p.fitness:50,10,100),a=p.avatar;
 if(!Number.isSafeInteger(a?.age)||a.age<6||a.age>100||!Number.isSafeInteger(a.since)||
    !Number.isFinite(now)||a.since>now)return base;
 const age=profileAt(a,now).age;
 const i=ageCurve.findIndex(q=>q[0]>age);
 if(i<0)return clamp(base*ageCurve.at(-1)[1],10,100);
 const [old,m]=ageCurve[i-1], [next,n]=ageCurve[i];
 return clamp(base*(m+(n-m)*(age-old)/(next-old)),10,100)
}
export function physique(p,now){
 const fitness=effectiveFitness(p,now),health=clamp(p.health??100,0,100);
 const energy=clamp(p.energy??70,0,100);
 const condition=(.45+.55*health/100)*(.7+.3*energy/100);
 const capacity=Math.round((55+fitness*.9)*condition);
 const run=Math.round((249+fitness*1.95)*condition);
 const walk=Math.round(160*(.62+.38*condition));
 const rangeCondition=(.2+.8*health/100)*(.55+.45*Math.min(1,energy/70));
 const sprintUnits=(1000+2000*(fitness-10)/90)*unitsPerMetre*rangeCondition;
 return {fitness,capacity,run,walk,recovery:(4+fitness*.065)*.16,health,energy,sprintUnits}
}
const speedAt=(b,r)=>Math.max(b.walk,b.run*(speedMinimum+speedDecline*r/b.capacity));
const runSecondsLeft=(b,r)=>b.sprintUnits/(b.run*outdoorRunScale*speedDecline)*
 Math.log1p(speedDecline*r/(speedMinimum*b.capacity));
// Integrate dr/dt=-current game sprint speed / full-distance budget.
// The same calculation is used for a render step, local prediction and
// server heartbeats. Reserve stays in the existing saved effort units.
export function advanceSprint(b,reserve,seconds){
 const left=runSecondsLeft(b,reserve),active=Math.max(0,Math.min(seconds,left));
 if(active>=left-1e-10)return {active,reserve:0,distance:b.sprintUnits*reserve/b.capacity};
 const k=b.run*outdoorRunScale*speedDecline/b.sprintUnits;
 const delta=Math.min(reserve,-(reserve+b.capacity*speedMinimum/speedDecline)*Math.expm1(-active*k));
 return {active,reserve:reserve-delta,distance:b.sprintUnits*delta/b.capacity}
}
export function endurance(p,now){
 const body=physique(p,now),{capacity,recovery}=body;
 const r=p.effort;
 const elapsed=r?Math.max(0,(now-r.at)/second):0;
 const initial=Math.min(r?.reserve??capacity,capacity);
 const sprint=r?.running?advanceSprint(body,initial,Math.min(elapsed,6)):{active:0,reserve:initial};
 const {active}=sprint;
 const tired=!!r?.tired||r?.running&&sprint.reserve<=1e-8;
 const sprinting=!!r?.running&&elapsed<6&&!tired;
 // A missed heartbeat bounds the amount debited, not a grant of rest.
 // Rest begins only when the server accepts a stop (including winded).
 const strain=clamp((r?.strain??0)+active,0,24);
 const recoveryDelay=2+strain*.25;
 const resting=r&&!r.running?Math.max(0,elapsed-recoveryDelay):0;
 const reserve=clamp(sprint.reserve+resting*recovery/(1.4+strain*.15),0,capacity);
 const ratio=reserve/capacity,winded=!!tired&&ratio<.42;
 const speed=speedAt(body,reserve);
 return {...body,active,reserve,ratio,winded,sprinting,speed,strain,
  remaining:runSecondsLeft(body,reserve),canRun:!winded&&body.health>30&&body.energy>=5}
}
export function resolveEffort(p,now,run){
 const b=endurance(p,now);
 const prev=p.effort;
 // Record a rest only once. Repeated reads, menus and unrelated actions
 // cannot restart the recovery delay or award the same distance twice.
 if(run||prev?.running){
  const running=!!run&&b.canRun;
  p.effort={at:now,reserve:b.reserve,running,tired:b.winded,strain:b.reserve>=b.capacity?0:b.strain};
  p.runSeconds=(p.runSeconds||0)+b.active
 }
 return b
}
export function contestRating(p,now){
 const b=endurance(p,now);
 return Math.round((b.fitness*.65+b.energy*.25+b.health*.10)*(.5+.5*b.ratio))
}

// Opposed actions always include the same underlying physical score.
// The defender keeps possession on a tie. Only the server draws the roll.
export function protectedConflictParticipant(p){
 const age=p?.age??p?.avatar?.age;
 return !Number.isSafeInteger(age)||age<18||age>=60||p.child===true||p.pregnant===true||
  p.nurse===true||p.attendant===true||/医生|医师|护士|药师/.test(p.job||'');
}

export const challenges={
 steering:{name:'争抢驾驶权',cost:12,drain:25},
 scuffle:{name:'街头冲突',cost:12,drain:32},
 seize:{name:'争抢物品',cost:8,drain:23},
 tug:{name:'拔河',cost:6,drain:26},
 race:{name:'折返跑',cost:6,drain:30}
};
export function duel(p,opponent,kind,now,roll){
 const q=challenges[kind];
 const score=actor=>{
  const base=contestRating(actor,now),body=endurance(actor,now);
  const value=kind==='race'?base*.65+body.speed*.04+body.remaining*.57:
   kind==='tug'?base*.7+body.fitness*.3:base;
  return {base,fitness:body.fitness,health:body.health,energy:body.energy,
   stamina:Math.round(body.ratio*100),total:Math.round(value)}
 };
 const left=score(p),right=score(opponent);
 const chance=Math.floor(roll()*37)-18;
 const margin=left.total-right.total-chance;
 return {kind,left,right,chance,margin,won:margin>0,cost:q.cost}
}
export function spendEffort(p,kind,now){
 const b=endurance(p,now),q=challenges[kind];
 p.energy=Math.max(0,b.energy-q.cost);
 const reserve=Math.max(0,b.reserve-q.drain);
 p.effort={at:now,reserve,running:false,tired:reserve<1,strain:b.strain}
}


// A renderer may predict effort of actual displayed sprint frames while a
// stride request is in flight. This estimate never becomes saved state.
export function createEffortDisplay(){
 let previousAt,localReserve,wasRunning=false;
 return {
  sample(p,worldMs,now,running,{hold=false}={}){
   const b=endurance(p,worldMs);
   if(running||(hold||p.effort?.running)&&localReserve!==undefined){
    const dt=running&&wasRunning?clamp((now-previousAt)/1000,0,.16):0;
    localReserve=Math.min(b.reserve,localReserve===undefined?b.reserve:advanceSprint(b,Math.min(localReserve,b.capacity),dt).reserve);
    if(localReserve<b.reserve){
     b.reserve=localReserve;b.ratio=localReserve/b.capacity;b.remaining=runSecondsLeft(b,localReserve);
     b.speed=speedAt(b,localReserve);
     if(localReserve===0){b.winded=true;b.canRun=false}
    }
   }else localReserve=undefined;
   wasRunning=running;previousAt=now;
   return b
  },
  resetTiming(){previousAt=undefined;wasRunning=false},
  reset(){previousAt=localReserve=undefined;wasRunning=false}
 }
}

// One real second advances the shared clock by 50,000 ms. The server
// and the renderer sample the same curve, including a lost heartbeat.
const second=50000;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function physique(p){
 const fitness=clamp(p.fitness??50,10,100),health=clamp(p.health??100,0,100);
 const energy=clamp(p.energy??70,0,100);
 const condition=(.45+.55*health/100)*(.7+.3*energy/100);
 const capacity=Math.round((55+fitness*.9)*condition);
 const run=Math.round((249+fitness*1.95)*condition);
 const walk=Math.round(160*(.62+.38*condition));
 return {fitness,capacity,run,walk,recovery:4+fitness*.065,health,energy}
}
export function endurance(p,now){
 const body=physique(p),{capacity,recovery}=body;
 const r=p.effort;
 const elapsed=r?Math.max(0,(now-r.at)/second):0;
 const initial=Math.min(r?.reserve??capacity,capacity);
 // Normal street sprint spends about one-third of a fresh default meter in ten real seconds.
 const burn=(8.5-body.fitness*.045)*.48;
 const active=r?.running?Math.min(elapsed,6,initial/burn):0;
 const tired=!!r?.tired||r?.running&&initial<=active*burn+.00001;
 const sprinting=!!r?.running&&elapsed<6&&!tired;
 // A missed heartbeat bounds the amount debited, not a grant of rest.
 // Rest begins only when the server accepts a stop (including winded).
 const strain=clamp((r?.strain??0)+active,0,24);
 const recoveryDelay=2+strain*.25;
 const resting=r&&!r.running?Math.min(120,Math.max(0,elapsed-recoveryDelay)):0;
 const reserve=clamp(initial-active*burn+resting*recovery/(1.4+strain*.15),0,capacity);
 const ratio=reserve/capacity,winded=!!tired&&ratio<.42;
 const speed=Math.max(body.walk,Math.round(body.run*(.77+.23*ratio)));
 return {...body,active,reserve,ratio,winded,sprinting,speed,burn,strain,
  remaining:reserve/burn,canRun:!winded&&body.health>30&&body.energy>=5}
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
    localReserve=Math.min(b.reserve,localReserve===undefined?b.reserve:Math.max(0,localReserve-dt*b.burn));
    if(localReserve<b.reserve){
     b.reserve=localReserve;b.ratio=localReserve/b.capacity;b.remaining=localReserve/b.burn;
     b.speed=Math.max(b.walk,Math.round(b.run*(.77+.23*b.ratio)));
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

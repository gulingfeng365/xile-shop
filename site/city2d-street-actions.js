// Contextual street actions: board, carjack, robbery. Pure helpers for HUD + tests.
export const ROBBERY_RANGE=46;
export const CARJACK_RANGE=58;
export const BOARD_RANGE=52;
export const ROBBERY_COOLDOWN_MS=45000;

export function robberyPayout(seed=1){
 const n=Math.abs(Math.floor(Number(seed)||1));
 return 20+(n*37)%161;
}

export function nearbyRobberyTarget(people,x,y,range=ROBBERY_RANGE){
 let best=null,bestD=range;
 for(const p of people||[]){
  if(!p||p.vehicle||p.child)continue;
  const d=Math.hypot((p.x??0)-x,(p.y??0)-y);
  if(d<=bestD){best=p;bestD=d}
 }
 return best;
}

export function isProtectedStreetVehicle(v){
 if(!v)return true;
 if(v.bus||v.tram||v.special||v.ownVehicle)return true;
 if(v.depotKey&&!v.npcOwned)return true;
 if(v.selfParked&&!v.npcOwned)return true;
 return false;
}

export function nearbyCarjackTarget(vehicles,x,y,range=CARJACK_RANGE){
 let best=null,bestD=range;
 for(const v of vehicles||[]){
  if(isProtectedStreetVehicle(v))continue;
  const speed=Math.hypot(v.dx||0,v.dy||0);
  // NPC street cars stay takeable while parked, yielding, or driving.
  // Other ambient cars still need to be slow, stopped, braking, or yielding.
  if(!v.npcOwned&&speed>90&&!v.stopped&&!v.brake&&!v.yielding&&!v.waiting)continue;
  const d=Math.hypot((v.x??0)-x,(v.y??0)-y);
  if(d<=bestD){best=v;bestD=d}
 }
 return best;
}

export function nearbyBoardTarget({parked=[],bus=null,x,y}={}){
 if(bus&&Math.hypot(bus.x-x,bus.y-y)<=BOARD_RANGE+18)return {kind:'bus',target:bus};
 let best=null,bestD=BOARD_RANGE;
 for(const p of parked){
  if(!p?.spot)continue;
  const d=Math.hypot(p.spot.x-x,p.spot.y-y);
  if(d<=bestD){best=p;bestD=d}
 }
 return best?{kind:'vehicle',target:best}:null;
}

export function createRobberyMemory(){
 const until=new Map();
 return {
  ready(id,now){return (until.get(id)??0)<=now},
  mark(id,now,ms=ROBBERY_COOLDOWN_MS){until.set(id,now+ms)}
 };
}

export function resolveRobbery({npc,now,memory,immune=false,seed}={}){
 if(!npc)return {ok:false,message:'附近没有可抢劫的街坊。'};
 const id=npc.id||npc.alias||npc.name||'npc';
 if(memory&&!memory.ready(id,now))return {ok:false,message:'对方已经防备，暂时无法再抢。'};
 memory?.mark(id,now);
 const roll=(Math.abs(Math.floor(Number(seed??now??1)))%10);
 if(roll<=1)return {ok:false,resisted:true,wanted:!immune,message:'对方反抗/报警'};
 if(roll===2)return {ok:false,fled:true,wanted:!immune,message:'对方逃跑并报警'};
 const amount=robberyPayout(seed??(npc.x||0)+(npc.y||0)+now);
 return {ok:true,amount,wanted:!immune,message:'抢劫成功 +'+amount+' 联邦币'};
}

export function resolveCarjack({vehicle,immune=false}={}){
 if(!vehicle)return {ok:false,message:'附近没有可抢的车辆。'};
 return {ok:true,wanted:!immune,message:'已把司机拉到人行道，你坐进了驾驶座。'};
}

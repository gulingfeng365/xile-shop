// Isolated fixture, not imported into the site/Worker and not a fare authority.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const validPoint=p=>typeof p?.id==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function plan({begin,end,stops,departures,allowed,walkLimit=220,walkCost=1}){
 if(!validPoint(begin)||!validPoint(end)||!(allowed instanceof Set))return null;
 const nodes=new Map([begin,end,...stops].filter(validPoint).map(p=>[p.id,p]));
 const edges=new Map([...nodes.keys()].map(k=>[k,[]]));
 for(const a of nodes.values())for(const b of nodes.values()){
  const d=distance(a,b);
  if(a.id!==b.id&&d<=walkLimit)edges.get(a.id).push({kind:'walk',from:a.id,to:b.id,cost:d*walkCost});
 }
 for(const s of departures){
  if(!allowed.has(s.mode)||!nodes.has(s.from)||!nodes.has(s.to)||s.from===s.to||
     !s.physical||!s.serviceId||!s.vehicleId||!s.departureId||!Number.isFinite(s.cost)||s.cost<0)continue;
  edges.get(s.from).push({...s,kind:'ride'});
 }
 const seen=new Set(),frontier=[{at:begin.id,cost:0,legs:[]}];
 while(frontier.length){
  frontier.sort((a,b)=>a.cost-b.cost);
  const current=frontier.shift();
  if(current.at===end.id)return current;
  if(seen.has(current.at))continue;
  seen.add(current.at);
  for(const leg of edges.get(current.at))if(!seen.has(leg.to))
   frontier.push({at:leg.to,cost:current.cost+leg.cost,legs:[...current.legs,leg]});
 }
 return null;
}

// Neither route projection nor arrival advance can put actors somewhere.
// Map/navigation call this with observed state; the adapter starts actual motion.
export function runner(legs,{walk,depart,at,stoppedDoor,follow,chargeAndReserve,onState}){
 let index=0,state='ready',ticket=null;
 const set=value=>{state=value;onState?.(state,index)};
 const next=()=>{
  ticket=null;const leg=legs[index];
  if(!leg){set('arrived');return}
  if(leg.kind==='walk'){set('walk');walk(leg.to)}
  else set('wait');
 };
 return {
  get state(){return state},get index(){return index},
  start(){if(state!=='ready')return false;next();return true},
  cancel(){if(!['walk','wait','ready'].includes(state))return false;set('cancelled');return true},
  tick(){
   const leg=legs[index];
   if(!leg||state==='cancelled'||state==='arrived')return;
   if(state==='walk'&&at(leg.to)){index++;next();return}
   if(state==='wait'&&at(leg.from)&&stoppedDoor(leg)){
    ticket=chargeAndReserve(leg);
    if(!ticket?.ok)return;
    set('ride');depart(leg,ticket);
   }
   if(state==='ride'){
    follow(leg.vehicleId);
    if(!at(leg.to)||!stoppedDoor({...leg,at:leg.to,alight:true}))return;
    index++;next()
   }
  }
 };
}

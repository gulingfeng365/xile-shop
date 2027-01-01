import {readPublicClock,clockAnchorAccepted} from './city2d-world-calendar.js';
import {findFootPath,roadsideWalkingPath} from './city2d-journey-guide.js?v=obliqueCross1340';
import {budgetExpired} from './city2d-path-budget.js';
// Cosmetic road phase only. The authoritative published sample never
// substitutes for the server's persisted world or any business time.
// The ordinary HUD refresh interval is 30s. Beyond this small allowance
// a missing refresh is not permission to paint unobserved further motion.
export const roadVisualStaleMs=36000;
export const roadVisualMaxDriftMs=1600;
export function createTrafficClock(){
 let sample=null,lastAccepted=null;
 const strictPhase=frameAt=>{
  if(!sample||!Number.isFinite(frameAt))return null;
  return Math.max(sample.floorPhase,sample.phase+(sample.paused?0:Math.max(0,frameAt-sample.receivedAt)+sample.transitDelay))
 };
 const visualPhase=frameAt=>{
  if(!sample||!Number.isFinite(frameAt))return null;
  if(sample.epoch===null)return strictPhase(frameAt); // retain legacy scene behavior
  const elapsed=sample.paused?0:Math.min(roadVisualStaleMs,Math.max(0,frameAt-sample.receivedAt));
  if(sample.slewing){
   // A response was sampled before it reached the browser. Reconcile only
   // the already existing display estimate; never freeze it while a raw
   // sample catches up, or teleport it on faster network round-trips.
   const remaining=Math.max(0,1-elapsed/sample.correctionWindow);
   return sample.phase+elapsed+sample.correctionMs*remaining;
  }
  return Math.max(sample.visualFloorPhase,sample.phase+elapsed)
 };
 return {
  observe(value,receivedAt,requestAt=null){
   const next=readPublicClock(value);
   if(!next){sample=null;if(value===null)lastAccepted=null;return false}
   if(!clockAnchorAccepted(lastAccepted,next,receivedAt))return false;
   const oldPhase=visualPhase(receivedAt),lastStrict=strictPhase(receivedAt);
   const floorPhase=next.epoch!==null&&lastStrict!==null?lastStrict:next.phase;
   const visualFloorPhase=next.epoch!==null&&oldPhase!==null?oldPhase:floorPhase;
   const drift=oldPhase===null?0:oldPhase-next.phase;
   // New/pause/resume/revision/large-skew samples retain their existing
   // signed-anchor semantics. Do not blend between different clock eras.
   const sameEra=next.epoch!==null&&sample?.epoch===next.epoch&&sample.revision===next.revision&&
    !sample.paused&&!next.paused&&receivedAt-sample.receivedAt<=roadVisualStaleMs;
   // A response sent before its own network transit can land behind the
   // previous projection. Keep that projection ONLY inside this request's
   // measured uncertainty. Never add a round trip to the returned phase.
   // Keep the original sample for validation, pause, and revision checks.
   const lag=lastStrict-next.phase,roundTrip=receivedAt-requestAt;
   const transitDelay=sameEra&&next.rate===sample.rate&&Number.isFinite(requestAt)&&
    requestAt>=sample.receivedAt&&roundTrip>=0&&roundTrip<=roadVisualMaxDriftMs&&
    lag>0&&lag<=roundTrip+1?Math.min(lag,roundTrip):0;
   const slewing=sameEra&&Number.isFinite(drift);
   const correctionMs=slewing?drift:0;
   const blendRate=Math.abs(drift)>roadVisualMaxDriftMs?.08:.15;
   const correctionWindow=Math.max(1000,Math.abs(correctionMs)/blendRate);
   sample={...next,transitDelay,floorPhase,visualFloorPhase,receivedAt,slewing,correctionMs,correctionWindow};lastAccepted=sample;return true;
  },
  paused(){return sample?.paused??null},
  phase:strictPhase,visualPhase
 };
}

// A traffic phase can be valid while a user has no map character. Never
// infer boarding authority from visible traffic or the absence of a pause.
export function departureIssue(status,result){
 if(status===401)return '请先登录官网账号，再回到站点上车。';
 if(result?.code==='clock-unavailable'||result?.code==='clock-behind-state')
  return '正式世界时钟异常，恢复同步后才能上车。';
 if(status!==200)return '暂时无法核实正式世界状态，请稍后重新打开交通。';
 if(result?.admission==='world-not-ready')return '正式世界尚未初始化，暂不能上车。';
 if(result?.admission==='new-player')return '官网已登录，开放世界角色尚未建档，请前往账户查看。';
 if(!result?.me)return '尚未读取到当前角色，暂不能上车。';
 const sample=result.trafficClock;
 if(!readPublicClock(sample)||typeof result.paused!=='boolean'||sample.paused!==result.paused)
  return '正式世界时钟异常，恢复同步后才能上车。';
 return result.paused?'正式世界已暂停，可步行到站，恢复运行后才能上车。':'';
}
// One real two-stop service over the existing Silver Ginkgo campus street.
// A departure is shared by every viewer with the same world-clock phase.
export const silverBusStops=['银杏路','大学路'];
export function silverBusAt(t,stops,key){
 if(!Number.isFinite(t)||!stops?.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return null;
 const period=46000,cycle=Math.floor(t/period),route='silver-bus:01';
 if(!Number.isSafeInteger(cycle)||key!=null&&key!==route)return null;
 const phase=t-cycle*period;
 if(phase<0||phase>=period)return null;
 const from=phase<23000?0:1,to=1-from,q=phase%23000;
 const stopped=q<9000;
 const progress=Math.min(1,Math.max(0,(q-9000)/14000));
 const a=stops[from],b=stops[to],x=a.x+(b.x-a.x)*progress;
 const y=a.y+(b.y-a.y)*progress;
 return {route,cycle,x,y,arrivalPhase:cycle*period+(from?period:23000),angle:from?Math.PI:0,d:from?-1:1,
  axis:0,bus:true,color:'#317865',stopped,atStop:stopped?silverBusStops[from]:null,
  nextStop:silverBusStops[to],doorX:x+(from?35:-35),doorY:stopped?a.doorY:y,
  curbX:stopped?a.x:undefined,curbY:stopped?a.doorY:undefined,spin:progress*100};
}

// The destination planner only advertises services with a physical boarding
// adapter. Private vehicles are deliberately outside the public-mode list.
export const publicTripModes=Object.freeze(['公交','出租车','大巴','有轨电车','地铁','高铁','渡轮','航空']);
export function planSilverTrip({from,destination,stops,modes,maxAccess=750,maxWalk=1700}){
 const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
 if(!valid(from)||!valid(destination))return {kind:'unavailable'};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const direct=distance(from,destination);
 const departure=stops?.map((a,i)=>{
  const b=stops[1-i];
  if(!valid(a)||!valid(b))return null;
  return {i,access:distance(a,from),exit:distance(b,destination)};
 }).filter(a=>a&&a.access<=maxAccess&&a.access+a.exit+(a.exit>maxAccess?Math.max(36,direct*.1):36)<direct)
 .sort((a,b)=>a.access+a.exit-b.access-b.exit)[0];
 if(modes?.has('公交')&&departure){
  const endpoints={from:silverBusStops[departure.i],to:silverBusStops[1-departure.i]};
  if(departure.exit<=maxAccess)return {kind:'bus',...endpoints};
  return {kind:'bus-partial',...endpoints,remaining:departure.exit,walkCandidate:departure.exit<=maxWalk};
 }
 return direct<=maxWalk?{kind:'walk'}:{kind:'unavailable'};
}

// Route selection may see several surveyed physical services, but still
// authorizes exactly one driven leg. Remaining walking is a separate plan.
export function planPhysicalBusTrip({from,destination,services,floorPoint,modes,walkingAccess,maxAccess=750,maxWalk=1700}){
 const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
 if(!valid(from)||!valid(destination))return {kind:'unavailable'};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),direct=distance(from,destination);
 let best=null;const checked=new Map();
 if(modes?.has('公交'))for(const leg of services??[]){
  if(leg.line?.mode!=='公交'||leg.from===leg.to)continue;
  const a=floorPoint(leg.from),b=floorPoint(leg.to);
  if(!valid(a)||!valid(b))continue;
  const straight=distance(a,from),exit=distance(b,destination),partial=exit>maxAccess;
  const penalty=exit+(partial?Math.max(36,direct*.1):36);
  if(straight>maxAccess||straight+penalty>=direct)continue;
  if(!checked.has(leg.from))checked.set(leg.from,walkingAccess?walkingAccess(from,a,leg.from):straight);
  const access=checked.get(leg.from),score=access+penalty;
  if(!Number.isFinite(access)||access<straight-1e-6||access>maxAccess||score>=direct)continue;
  if(!best||(best.partial&&!partial)||(best.partial===partial&&(access<best.access||access===best.access&&score<best.score)))
   best={leg,partial,score,exit,access}
 }
 if(!best)return direct<=maxWalk?{kind:'walk'}:{kind:'unavailable'};
 const {leg:{from:begin,to,line},partial,exit}=best;
 return partial?{kind:'bus-partial',from:begin,to,line,remaining:exit,walkCandidate:exit<=maxWalk}:
  {kind:'bus',from:begin,to,line}
}

// Only include active, certified directed services supplied by the map. Every
// boarding, transfer, and final walk must have its own actual foot path.
// Limits bound the local search and never turn a disconnected trip into a ride.
export function planVerifiedPublicTrip({from,destination,services,floorPoint,modes,verifiedWalking,
 maxAccess=Infinity,maxWalk=Infinity,maxTransfer=Infinity,maxBoardings=6,verifiedLongWalking=null,verifiedLongAccess=true,stopWalkLimit=(_name,base)=>base,pathBudget=null,maxWalks=480,prioritizeDirectWalk=false}){
 const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
 if(!point(from)||!point(destination))return {kind:'unavailable'};
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const cache=new Map();let walksRemaining=maxWalks;
 function connection(a,b,limit){
  if(!point(a)||!point(b)||gap(a,b)>limit)return Infinity;
  if(budgetExpired(pathBudget))return Infinity;
  if(gap(a,b)>1700&&verifiedLongWalking){
   const proof=longConnection(a,b);
   return proof?proof.distance:Infinity;
  }
  const key=[a.x,a.y,b.x,b.y].join(',');
  if(!cache.has(key)){if(walksRemaining--<=0||budgetExpired(pathBudget))return Infinity;cache.set(key,verifiedWalking(a,b))}
  const d=cache.get(key);
  return Number.isFinite(d)&&d>=gap(a,b)-1e-6&&d<=limit?d:Infinity
 }
 const straight=gap(from,destination);
 const longCache=new Map();let longQueries=48;
 function longConnection(a,b){
  if(!verifiedLongWalking||!point(a)||!point(b))return null;
  const key=[a.x,a.y,b.x,b.y].join(',');
  if(!longCache.has(key)){
   if(longQueries--<=0)return null;
   const proof=verifiedLongWalking(a,b);
   longCache.set(key,proof&&Array.isArray(proof.points)&&proof.points.length&&
    Number.isFinite(proof.distance)&&proof.distance>=gap(a,b)-1e-6?proof:null);
  }
  return longCache.get(key);
 }
 // The early bus checks must not starve a fresh short cross-district walk
 // on every repeated UI slice. Keep only a proof from this exact invocation.
 let directChecked=false,shortDirect=Infinity,directProof=null;
 function checkDirectWalk(){
  if(directChecked)return;
  directChecked=true;
  shortDirect=connection(from,destination,maxWalk);
  directProof=Number.isFinite(shortDirect)?null:longConnection(from,destination);
 }
 const shortRegionalWalk=!!pathBudget&&!!verifiedLongWalking&&modes?.has('公交')&&straight>3400&&straight<=4800;
 // A repeated preview slice may be dedicated to fresh walking evidence if
 // the preceding order exhausted the budget. This is ordering only.
 if(shortRegionalWalk&&prioritizeDirectWalk)checkDirectWalk();
 // A cross-town walking proof can exhaust the UI slice before a rider
 // already at a platform gets a chance to check the two short connectors.
 // A verified walk shorter than straight-line distance beats any all-foot path.
 if(pathBudget&&modes?.has('公交')&&maxBoardings>=1){
  // For a distant destination at the stop itself, prove a short walk
  // to the departure before spending the slice on a cross-city footpath.
  let directRide=null,leastWalk=straight>1700?1700:Math.min(29,straight);
  for(const leg of services??[]){
   if(leastWalk===0||budgetExpired(pathBudget))break;
   if(leg.line?.mode!=='公交'||!leg.line.route||leg.from===leg.to)continue;
   const end=floorPoint(leg.to);
   if(!point(end)||gap(end,destination)>=Math.min(29,leastWalk))continue;
   const start=floorPoint(leg.from);
   if(!point(start)||gap(from,start)+gap(end,destination)>=leastWalk)continue;
   const access=connection(from,start,stopWalkLimit(leg.from,maxAccess));
   if(access>=leastWalk)continue;
   const walk=access+connection(end,destination,maxWalk);
   if(walk<leastWalk){leastWalk=walk;directRide=leg}
  }
  if(directRide)return {kind:'bus',...directRide,legs:[directRide],walkingDistance:leastWalk,accessProof:undefined};
  // 142–200m at the current map scale can otherwise enter all expensive
  // regional transfer scans first. Retain a real verified all-foot proof
  // before those scans, not a straight-line guess. A nearby proven bus
  // above still wins; any later verified shorter trip can still replace it.
  if(shortRegionalWalk)checkDirectWalk();
  // Match a single shared platform before an expensive city-wide walk.
  // Keep the same walking proofs and route-reuse constraints as the queue.
  if(maxBoardings>=2){
   const departures=new Map();
   for(const leg of services??[]){
    if(budgetExpired(pathBudget))break;
    if(leg.line?.mode!=='公交'||!leg.line.route||leg.from===leg.to)continue;
    const end=floorPoint(leg.to);
    if(!point(end)||gap(end,destination)>=leastWalk)continue;
    if(!departures.has(leg.from))departures.set(leg.from,[]);
    departures.get(leg.from).push({leg,end});
   }
   let transferRide=null;
   for(const first of services??[]){
    if(leastWalk===0||budgetExpired(pathBudget))break;
    if(first.line?.mode!=='公交'||!first.line.route||first.from===first.to||!departures.has(first.to))continue;
    const start=floorPoint(first.from),hub=floorPoint(first.to);
    if(!point(start)||!point(hub)||gap(from,start)>=leastWalk)continue;
    for(const {leg,end} of departures.get(first.to)){
     if(first.line.route===leg.line.route||leg.to===first.from)continue;
     const walk=connection(from,start,stopWalkLimit(first.from,maxAccess))+
      connection(hub,hub,stopWalkLimit(leg.from,maxTransfer))+connection(end,destination,maxWalk);
     if(walk<leastWalk){leastWalk=walk;transferRide={kind:'bus',...first,legs:[first,leg],walkingDistance:walk,accessProof:undefined}}
    }
   }
   if(transferRide)return transferRide;
   // At a signed endpoint, check the short interchange before a city-wide
   // walking search. Same-name platforms can be across several streets.
   if(modes.has('地铁')){
    let bestMixed=null,bestWalk=Math.min(straight,1700);
    for(const rail of services){
     if(rail.line?.mode!=='地铁'||!rail.line.route||rail.from===rail.to)continue;
     for(const bus of services){
      if(budgetExpired(pathBudget))break;
      if(bus.line?.mode!=='公交'||!bus.line.route||bus.from===bus.to||bus.line.route===rail.line.route)continue;
      const [a,b]=rail.to===bus.from?[rail,bus]:[bus,rail];
      if(a.to!==b.from||a.from===b.to)continue;
      const start=floorPoint(a.from,a.line.mode),end=floorPoint(b.to,b.line.mode);
      if(!point(start)||!point(end)||gap(from,start)+gap(end,destination)>=29)continue;
      const arrive=floorPoint(a.to,a.line.mode),depart=floorPoint(b.from,b.line.mode);
      const access=connection(from,start,stopWalkLimit(a.from,maxAccess));
      const exit=connection(end,destination,maxWalk);
      const walk=access+exit+connection(arrive,depart,stopWalkLimit(b.from,Math.min(1700,maxTransfer)));
      if(walk<bestWalk){
       bestWalk=walk;bestMixed={kind:'bus',...a,legs:[a,b],walkingDistance:walk,lastWalkDistance:exit};
      }
     }
    }
    if(bestMixed)return bestMixed;
   }
  }
 }
 // For a long trip between two local catchments, verify the short
 // approaches and the physical interchange before the city-wide walk
 // can spend every UI slice on the same unsuccessful search.
 if(pathBudget&&verifiedLongWalking&&straight>3400&&modes?.has('公交')&&maxBoardings>=2){
  const nearStart=[],nearEnd=[],options=[];
  for(const leg of services??[]){
   if(budgetExpired(pathBudget))break;
   if(leg.line?.mode!=='公交'||!leg.line.route||leg.from===leg.to)continue;
   const a=floorPoint(leg.from,'公交'),b=floorPoint(leg.to,'公交');
   if(!point(a)||!point(b))continue;
   if(gap(from,a)<=1700){
    const first={leg,a,b};
    nearStart.push(first);
    if(gap(b,destination)<=1700)options.push({first,last:first,lower:gap(from,a)+gap(b,destination)});
   }
   if(gap(b,destination)<=1700)nearEnd.push({leg,a,b});
  }
  for(const first of nearStart)for(const last of nearEnd){
   if(budgetExpired(pathBudget))break;
   if(first.leg.line.route===last.leg.line.route||first.leg.from===last.leg.to)continue;
   const bridge=gap(first.b,last.a),lower=gap(from,first.a)+bridge+gap(last.b,destination);
   if(bridge<=Math.min(4000,maxTransfer)&&lower<straight)options.push({first,last,lower});
  }
  let offer=null,least=straight;
  for(const {first,last,lower} of options.sort((a,b)=>a.lower-b.lower)){
   if(lower>=least||budgetExpired(pathBudget))break;
   const limit=stopWalkLimit(first.leg.from,maxAccess);
   const access=connection(from,first.a,limit),exit=connection(last.b,destination,maxWalk);
   if(access+exit+(first===last?0:gap(first.b,last.a))>=least)continue;
   const approach=access>750?longConnection(from,first.a):undefined;
   if(access>750&&(!approach||approach.distance>limit||
      approach.points.at(-1)?.[0]!==first.a.x||approach.points.at(-1)?.[1]!==first.a.y))continue;
   const legs=[first.leg];
   let walk=(approach?.distance??access)+exit;
   if(first!==last){
    const bridge=gap(first.b,last.a);
    if(bridge>1700){
     const transfer=longConnection(first.b,last.a),end=transfer?.points.at(-1);
     if(end?.[0]!==last.a.x||end?.[1]!==last.a.y||transfer.distance>maxTransfer)continue;
     walk+=transfer.distance;
    }else walk+=connection(first.b,last.a,maxTransfer);
    legs.push(last.leg);
   }
   if(walk<least){
    least=walk;offer={kind:'bus',...first.leg,legs,walkingDistance:walk,accessProof:approach,lastWalkDistance:exit};
   }
  }
  if(offer)return offer;
 }
 checkDirectWalk();
 const direct=directProof?.distance??shortDirect;
 const walkPlan=directProof?{kind:'walk',walkingProof:directProof}:{kind:'walk'};
 let best=Number.isFinite(direct)?{kind:'walk',score:direct}:null,partial=null,longBus=null;
 const bestScore=()=>best?.kind==='walk'&&verifiedLongWalking?Infinity:best?.score??Infinity;
 const transitModes=new Set(['公交','地铁','有轨电车','高铁','普通铁路','大巴','渡轮']);
 if(![...transitModes].some(mode=>modes?.has(mode)))return best?walkPlan:budgetExpired(pathBudget)?{kind:'pending'}:{kind:'unavailable'};
 const routes=[];
 for(const leg of services??[]){
  if(!modes?.has(leg.line?.mode)||!transitModes.has(leg.line.mode)||!leg.line.route||leg.from===leg.to)continue;
  const start=floorPoint(leg.from,leg.line.mode),end=floorPoint(leg.to,leg.line.mode);
  if(point(start)&&point(end))routes.push({leg,start,end,route:leg.line.route,
    cost:90+gap(start,end)*.08})
 }
 const queue=[],keep=new Map();
 function push(segment,path,walk,score){
  const used=[...path.map(r=>r.route),segment.route].sort().join('/');
  const key=segment.end.x+','+segment.end.y+';'+used;
  if(score>=(keep.get(key)??Infinity)||score>=bestScore())return;
  keep.set(key,score);queue.push({path:[...path,segment],walk,score,key});
 }
 const accessResolved=[];
 const accessLowerBound=seg=>gap(from,seg.start)+gap(seg.end,destination);
 const walkingLimit=directProof?.comparisonDistance??(Number.isFinite(direct)?direct:straight);
 for(const segment of routes.sort((a,b)=>accessLowerBound(a)-accessLowerBound(b))){
  const walk=connection(from,segment.start,stopWalkLimit(segment.leg.from,maxAccess));
  if(Number.isFinite(walk)){
   const approach=walk>750?longConnection(from,segment.start):null;
   push(approach?{...segment,approach}:segment,[],walk,walk+segment.cost);continue
  }
  // Expand beyond the old 31 m access cutoff only where a real running
  // service could lower walking on this trip. No proof means no bus given.
  const rawAccess=gap(from,segment.start);
  if(verifiedLongAccess&&rawAccess>maxAccess&&accessLowerBound(segment)<walkingLimit)
   accessResolved.push(segment);
 }
 const longApproaches=new Set();
 for(const segment of accessResolved){
  const key=segment.start.x+','+segment.start.y;
  if(!longApproaches.has(key)&&longApproaches.size>=24)continue;
  longApproaches.add(key);
  const approach=longConnection(from,segment.start);
  if(approach&&approach.distance+gap(segment.end,destination)<walkingLimit)
   push({...segment,approach},[],approach.distance,approach.distance+segment.cost);
 }
 let budget=160;
 while(queue.length&&budget-->0){
  queue.sort((a,b)=>b.score-a.score);
  const f=queue.pop();
  if(f.score!==keep.get(f.key)||f.score>=bestScore())continue;
  const here=f.path.at(-1),exit=connection(here.end,destination,maxWalk),walking=f.walk+exit,score=f.score+exit;
  if(Number.isFinite(exit)&&walking<walkingLimit&&(!best||best.kind==='walk'||walking<best.walking||
     walking===best.walking&&score<best.score))best={kind:'bus',path:f.path,score,walking,lastWalk:exit};
  const remaining=gap(here.end,destination);
  // A full walked route decides whether a distant alighting point works.
  // If the direct search ran out of budget, use only its honest lower bound.
  const threshold=walkingLimit;
  if(!Number.isFinite(exit)&&f.walk+remaining<threshold&&(!longBus||f.walk+remaining<longBus.walking)){
   const proof=longConnection(here.end,destination);
   const walked=f.walk+(proof?.distance??Infinity);
   if(proof&&walked<threshold&&(!longBus||walked<longBus.walking||
      walked===longBus.walking&&f.score<longBus.score))
    longBus={path:f.path,walking:walked,score:f.score,finalWalk:proof.distance};
  }
  // A partial trip is worth offering only when a genuinely reachable
  // service advances the journey by more than the actual access walk.
  if(!Number.isFinite(exit)&&remaining>maxWalk&&remaining+f.walk+36<gap(from,destination)&&
     (!partial||remaining<partial.remaining||remaining===partial.remaining&&f.score<partial.score))
   partial={path:f.path,remaining,score:f.score};
  if(f.path.length>=maxBoardings)continue;
  for(const next of routes){
   if(f.path.some(q=>q.route===next.route))continue;
   const transfer=connection(here.end,next.start,stopWalkLimit(next.leg.from,maxTransfer));
   if(Number.isFinite(transfer))push(next,f.path,f.walk+transfer,f.score+transfer+next.cost)
  }
 }
 if(longBus&&(!best||best.kind==='walk')){
  const legs=longBus.path.map(p=>p.leg);
  return {kind:'bus',...legs[0],legs,walkingDistance:longBus.walking,accessProof:longBus.path[0].approach,longEgress:true,lastWalkDistance:longBus.finalWalk};
 }
 if(best?.kind==='walk')return walkPlan;
 if(!best){
  if(!partial)return budgetExpired(pathBudget)?{kind:'pending'}:{kind:'unavailable'};
  const legs=partial.path.map(p=>p.leg);
  return {kind:'bus-partial',...legs[0],legs,accessProof:partial.path[0].approach,remaining:partial.remaining,
   walkCandidate:false,walkable:false,lastStop:legs.at(-1).to}
 }
 const legs=best.path.map(p=>p.leg);
 const longEgress=best.lastWalk>1700;
 return {kind:'bus',...legs[0],legs,walkingDistance:best.walking,accessProof:best.path[0].approach,...(longEgress?{longEgress:true,lastWalkDistance:best.lastWalk}:{})};
}
export function verifyBusConnector(leg,from,destination,{floorPoint,walk,serves,maxTransfer=Infinity,maxWalk=Infinity,verifiedLongWalking=null}){
 const point=leg?serves(leg)?floorPoint(leg.from):null:destination;
 const limit=leg?maxTransfer:maxWalk;
 if(!point||!Number.isFinite(from?.x)||!Number.isFinite(from.y)||
    !Number.isFinite(point.x)||!Number.isFinite(point.y))return null;
 const gap=Math.hypot(point.x-from.x,point.y-from.y);
 const measured=gap<=limit&&gap<=1700?walk(from,point):null;
 if(Number.isFinite(measured)&&measured>=gap-1e-6&&measured<=limit)return {...point,name:leg?.from??destination.name};
 if(gap>1700&&gap<=limit&&!verifiedLongWalking){
  const far=walk(from,point);
  if(Number.isFinite(far)&&far>=gap-1e-6&&far<=limit)return {...point,name:leg?.from??destination.name};
 }
 // A short straight-line gap can still need a long walk around a wall.
 // Only retry an inconclusive local search, never override a measured limit.
 if(!verifiedLongWalking||leg&&(gap>maxTransfer||leg.line?.mode!=='公交'||
    gap<=1700&&measured!=null))return null;
 const proof=verifiedLongWalking(from,point);
 if(!Array.isArray(proof?.points)||!proof.points.length||!Number.isFinite(proof.distance)||proof.distance<gap-1e-6)return null;
 const end=proof.points.at(-1);
 if(!Array.isArray(end)||end.length!==2||end[0]!==point.x||end[1]!==point.y)return null;
 if(!leg)return {...point,walkingProof:proof};
 return proof.distance<=maxTransfer?{...point,name:leg.from,walkingProof:proof}:null
}
// Revalidate from the curb where the same page actually let the player off.
// A planned stop, a future ticket, or a stale client point cannot launch this.
export function verifyBusContinuation(trip,from,{currentScope,floorPoint,walk,serves,maxTransfer=Infinity,
 maxWalk=Infinity,verifiedLongWalking=null,maxLongWalk=Infinity}={}){
 const stop=trip?.actualAlight,legs=trip?.legs,i=trip?.index;
 if(!stop||typeof currentScope!=='string'||!currentScope||currentScope!==trip.scope||
    !Array.isArray(legs)||!Number.isInteger(i)||i<1||i>legs.length||legs[i-1]?.to!==stop.name||
    ![stop.x,stop.y,from?.x,from?.y].every(Number.isFinite)||Math.hypot(from.x-stop.x,from.y-stop.y)>=29)
  return {kind:'invalid'};
 const next=legs[i]??null,dest=trip.destination;
 if(!Number.isFinite(dest?.x)||!Number.isFinite(dest.y)||!dest.name)return {kind:'invalid'};
 const busChange=next?.line?.mode==='公交'&&legs[i-1].line?.mode==='公交'&&
  next.line.route&&legs[i-1].line.route&&next.line.route!==legs[i-1].line.route;
 const canSearchFar=typeof verifiedLongWalking==='function'&&(busChange||
  !next&&(trip.longEgress||trip.partial)&&Math.hypot(dest.x-from.x,dest.y-from.y)<=maxLongWalk);
 const verifiedFar=canSearchFar?(a,b)=>{
  if(next&&Math.hypot(a.x-b.x,a.y-b.y)>maxLongWalk)return null;
  const proof=verifiedLongWalking(a,b),end=proof?.points?.at?.(-1);
  return Array.isArray(end)&&end.length===2&&end[0]===b.x&&end[1]===b.y?proof:null;
 }:null;
 const point=verifyBusConnector(next,from,dest,{floorPoint,walk,serves,maxTransfer,maxWalk,verifiedLongWalking:verifiedFar});
 return point?{kind:next?'transfer':'last',point,next}:{kind:'hold',next};
}
export function currentTripPlanner(position,options){
 // Keep only the most recent ordering hint, never route, proof or authority.
 // Identical short previews otherwise repeat an exhausted bus-first slice.
 let lastOrder=null;
 const sample=(destination,modes)=>{
  const raw=position(),from={x:raw?.[0],y:raw?.[1]};
  const settings=options(from,destination,modes),plan=settings.verifiedWalking?planVerifiedPublicTrip:planPhysicalBusTrip;
  const gap=Math.hypot(destination?.x-from.x,destination?.y-from.y);
  const short=!!settings.pathBudget&&!!settings.verifiedLongWalking&&modes?.has('公交')&&gap>3400&&gap<=4800;
  const orderKey=short?JSON.stringify([from.x,from.y,destination.x,destination.y,[...modes].sort()]):null;
  const same=short&&lastOrder?.key===orderKey;
  const prioritizeDirectWalk=!!(same&&(lastOrder.kind==='walk'||['pending','unavailable'].includes(lastOrder.kind)&&!lastOrder.walkFirst));
  const result=plan({...settings,from,destination,modes,prioritizeDirectWalk});
  lastOrder=short?{key:orderKey,kind:result.kind,walkFirst:prioritizeDirectWalk}:null;
  return {from,plan:result}
 };
 const signature=p=>JSON.stringify([p.kind,p.from,p.to,p.line?.route??p.line?.name,p.remaining,p.walkCandidate,p.longEgress,p.legs?.map(l=>[l.from,l.to,l.line.route])]);
 return {sample,confirm(destination,modes,previous){
  const fresh=sample(destination,modes);
  return {...fresh,changed:signature(fresh.plan)!==signature(previous.plan)};
 }}
}

// The origin and both terminal connectors must be on real pedestrian
// ground. Route scoring never considers a claimed position or a street
// vehicle's x/y to be a station.
function nearbyWalkablePoint(walkable,point){
 if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||typeof walkable!=='function')return null;
 if(walkable(point.x,point.y))return point;
 for(const radius of [6,12,18,28,40]){
  for(const [dx,dy] of [[radius,0],[-radius,0],[0,radius],[0,-radius],[radius,radius],[radius,-radius],[-radius,radius],[-radius,-radius]]){
   if(walkable(point.x+dx,point.y+dy))return {x:point.x+dx,y:point.y+dy};
  }
 }
 return null;
}
export function walkingConnectionDistance(from,point,{width,walkable,budget=null,maxNodes=null}={}){
 // Recover an imprecise origin only. A nearby substitute cannot prove
 // that the requested transfer platform or final door is reachable.
 const start=nearbyWalkablePoint(walkable,from);
 if(!Number.isFinite(width)||!start||!Number.isFinite(point?.x)||!Number.isFinite(point.y)||
    !walkable(point.x,point.y))return null;
 from=start;
 const passable=budget?budget.wrap(walkable):walkable;
 if(budgetExpired(budget))return null;
 // A short diagonal can graze a corner between ordinary ground samples.
 // Refine only the endpoint edges within the existing local retry range.
 const local=Math.hypot(point.x-from.x,point.y-from.y)<=420;
 const edge=(a,b,u,v)=>{
  const precise=local&&(a===from.x&&b===from.y||u===point.x&&v===point.y);
  const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/(precise ? 0.5 : 3)));
  for(let i=1;i<=n;i++)if(!passable(a+(u-a)*i/n,b+(v-b)*i/n))return false;
  return true
 };
 if(edge(from.x,from.y,point.x,point.y))return Math.hypot(point.x-from.x,point.y-from.y);
 const nodeCap=maxNodes??(budget?900:null);
 for(const [cell,fallback] of [[10,3800],[4,4400]]){
  if(budgetExpired(budget))return null;
  if(cell===4&&Math.hypot(point.x-from.x,point.y-from.y)>420)break;
  const path=findFootPath([from.x,from.y],[point.x,point.y],{width,cell,maxNodes:nodeCap??fallback,passable,edgePassable:edge,deadline:budget?.deadline??null});
  if(!path.length||!edge(...path.at(-1),point.x,point.y))continue;
  let fromPoint=[from.x,from.y],length=0;
  for(const p of [...path,[point.x,point.y]]){length+=Math.hypot(fromPoint[0]-p[0],fromPoint[1]-p[1]);fromPoint=p}
  return length
 }
 return null
}

// Approximate longer routes on a coarser grid, but verify the resulting
// path on actual pedestrian ground. Budget exhaustion never proves access.
export function longWalkingConnection(from,to,{width,walkable,roadway=null,walkCost=roadway,spend=()=>true,budget=null}={}){
 const a=[from.x,from.y],b=[to.x,to.y],span=Math.hypot(b[0]-a[0],b[1]-a[1]);
 if(!Number.isFinite(width)||!Number.isFinite(span))return null;
 let probes=budget?12000:192000,baselineLeft=budget?8000:95000,weightedLeft=budget?4000:97000,weighted=false;
 const cached=new Map();
 const passable=(x,y)=>{
  if(budgetExpired(budget)||probes<=0||(weighted?weightedLeft:baselineLeft)<=0)return false;
  const integer=Number.isSafeInteger(x)&&Number.isSafeInteger(y);
  const key=integer?x*16777216+y:null;
  if(integer&&cached.has(key))return cached.get(key);
  if(probes--<=0)return false;
  if(!spend(weighted?'roadside':'baseline')){
   if(weighted)weightedLeft=0;else baselineLeft=0;
   return false
  }
  if(weighted)weightedLeft--;else baselineLeft--;
  const result=walkable(x,y);
  if(integer)cached.set(key,result);
  return result
 };
 const edge=(x,y,u,v)=>{
  const precise=span<=420&&(x===a[0]&&y===a[1]||u===b[0]&&v===b[1]);
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/(precise ? 0.5 : 3)));
  if(n>probes)return false;
  for(let i=1;i<=n;i++)if(!passable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true
 };
 const proof=points=>{
  const compact=[];let prev=a,distance=0;
  for(const p of points){
   const leg=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
   if(!leg)continue;
   distance+=leg;
   const n=Math.ceil(leg/480);
   for(let i=1;i<=n;i++)compact.push([prev[0]+(p[0]-prev[0])*i/n,prev[1]+(p[1]-prev[1])*i/n]);
   prev=p
  }
  if(!compact.length)compact.push(b);
  return {distance,points:compact}
 };
 if(!passable(...a)||!passable(...b))return null;
 const direct=edge(...a,...b)?proof([b]):null;
 const exposure=roadway?(points=>{
  let risk=0,start=a;
  for(const end of points){
   const dx=end[0]-start[0],dy=end[1]-start[1],d=Math.hypot(dx,dy);
   const n=Math.max(1,Math.ceil(d/40));
   for(let i=0;i<n;i++)risk+=roadway(start[0]+dx*(i+.5)/n,start[1]+dy*(i+.5)/n)*d/n;
   start=end
  }
  return risk
 }):null;
 // A kilometre-scale detour needs fewer nodes and swept edges. The
 // collision checks below still sample every three ground units.
 const distant=!budget&&span>24000;
 const search=(cell,costAt=null)=>{
  const path=findFootPath(a,b,{width,cell,maxNodes:Math.min(budget?900:7200,1200+Math.ceil(span/cell)*(costAt?12:4)),passable,edgePassable:edge,costAt,lazySweep:!!budget&&!costAt||distant&&!!costAt,deadline:budget?.deadline??null});
  if(!path.length||!edge(...path.at(-1),...b))return null;
  const head=path[0],entry=edge(...a,...head)?[]:[[head[0],a[1]]];
  if(entry.length&&(!edge(...a,...entry[0])||!edge(...entry[0],...head)))return null;
  return proof([...entry,...path,b])
 };
 // Keep a proven baseline even if the optional safer-ground search
 // exhausts its remaining work budget or no quieter route is found.
 let baseline=direct;
 if(!baseline)for(const cell of (span<=420?[48,24,12]:[48,24])){
  if(probes<=0||baselineLeft<=0)break;
  baseline=search(cell);
  if(baseline)break
 }
 if(!exposure||!baseline)return baseline;
 if(span<=1600){
  // A formerly exempt short connector can run entirely along a live lane.
  // Prove and keep its actual shoulder path before executing the connection.
  const roadside=roadsideWalkingPath(a,b,{
    roadPlace:(x,y)=>{const value=roadway(x,y);return value>=1?'road':value>0?'zebra':null},edgePassable:edge
  });
  if(roadside){
   const preferred=proof(roadside),originalRisk=exposure(baseline.points);
   if(preferred.distance+2.8*exposure(preferred.points)<baseline.distance+2.8*originalRisk){
    preferred.comparisonDistance=Math.min(baseline.distance,preferred.distance);
    return preferred
   }
  }
 }
 const priorRisk=exposure(baseline.points);
 if(priorRisk<=Math.max(24,baseline.distance*.13))return baseline;
 // A crossing remains legal. Discourage walking along live vehicle lanes
 // without treating a missing sidewalk as a wall.
 weighted=true;
 const cell=span<=900?12:span<=1700?24:distant?240:span>9000?96:48;
 const roadAware=search(cell,(x,y)=>(distant ? .4 : 5)*cell*walkCost(x,y));
 if(!roadAware||roadAware.distance+5*exposure(roadAware.points)>=baseline.distance+5*priorRisk)
  return baseline;
 // Never call a weighted cost metres or exaggerate savings against a route
 // whose actual baseline geometry already has a shorter walk.
 roadAware.comparisonDistance=Math.min(baseline.distance,roadAware.distance);
 return roadAware
}

// Preserve a detour's forward rejoin point if a second live obstruction
// interrupts it. Without the sticky target, the player can repeatedly walk
// back toward an older bend instead of getting around the road body.
export function nextProvenWalkingChunk(proof,from,{edgePassable,passable,detour,preferPath=null,maxChunk=800,preserveWaypoints=false}){
 if(proof.pending){
  const {start,count,remaining,rejoin}=proof.pending;
  if(rejoin!=null){
   if(remaining.length)proof.rejoinGoal=rejoin-1;
   else{proof.cursor=rejoin;delete proof.rejoinGoal}
  }else proof.cursor=start+count-remaining.length;
  proof.pending=null
 }
 const points=proof.points,[x,y]=from;
 const gap=([a,b])=>Math.hypot(a-x,b-y);
 let cursor=proof.cursor??0;
 if(proof.rejoinGoal!=null&&gap(points[proof.rejoinGoal])<.15){
  cursor=proof.rejoinGoal+1;delete proof.rejoinGoal
 }
 while(cursor<points.length&&gap(points[cursor])<.15)cursor++;
 proof.cursor=cursor;
 if(cursor>=points.length)return null;
 function rejoin(i,walk){
  proof.rejoinGoal=i;
  proof.pending={start:cursor,rejoin:i+1,remaining:walk};
  return walk
 }
 function swept(i){
  const p=points[i];
  if(!passable(...p)||!edgePassable(x,y,...p))return null;
  const preferred=!preserveWaypoints&&preferPath?.([p]);
  return rejoin(i,preferred||[p])
 }
 function around(i){
  const p=points[i];
  if(!passable(...p))return null;
  const path=detour(p);
  return path?.length&&edgePassable(...path.at(-1),...p)?rejoin(i,[...path,p]):null
 }
 if(proof.rejoinGoal!=null){
  const i=proof.rejoinGoal,preferred=swept(i)??(preserveWaypoints?null:around(i));
  if(preferred)return preferred;
  if(preserveWaypoints)return null;
  // Do not turn back toward the blocked bend. Rejoin farther ahead if the
  // geometry permits it, or keep waiting at the actual position.
  const ahead=[];
  for(let j=Math.min(points.length-1,i+4);j>i;j--){
   if(gap(points[j])>560||!passable(...points[j]))continue;
   const forward=swept(j);if(forward)return forward;
   ahead.push(j);
  }
  // The old bend can be occupied while a second vehicle cuts off the
  // straight chord. Try a swept detour to the next clear forward bend.
  if(ahead.length)return around(ahead[0]);
  return null
 }
 const path=[];let [u,v]=from,distance=0;
 for(let i=cursor;i<points.length;i++){
  const [a,b]=points[i],d=Math.hypot(a-u,b-v);
  if((path.length&&distance+d>maxChunk)||!edgePassable(u,v,a,b))break;
  path.push([a,b]);distance+=d;u=a;v=b
 }
 if(path.length){
  const preferred=!preserveWaypoints&&preferPath?.(path);
  if(preferred)return rejoin(cursor+path.length-1,preferred);
  proof.pending={start:cursor,count:path.length,remaining:path};return path
 }
 if(preserveWaypoints)return null; // Do not bypass an authored crossing's next waypoint.
 const candidates=[];
 for(let i=Math.min(points.length-1,cursor+8);i>=cursor;i--){
  if(gap(points[i])>560||!passable(...points[i]))continue;
  const direct=swept(i);if(direct)return direct;
  candidates.push(i)
 }
 for(const i of candidates.slice(0,3)){
  const walk=around(i);if(walk)return walk
 }
 return null
}

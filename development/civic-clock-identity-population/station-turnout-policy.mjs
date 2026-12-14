
/** Private fictional NPC turnout model. Times are already in the contest's selected clock. */
const MAX=Number.MAX_SAFE_INTEGER;
const int=(v,l=0,h=MAX)=>Number.isSafeInteger(v)&&v>=l&&v<=h;
const need=(p,e)=>{if(!p)throw Error(e);};
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const ordered=(a,b)=>a<b?-1:a>b?1:0;
// Stable, non-cryptographic replay draw for simulation; keys and choices are private.
// Separate willingness and queue tie-break streams; the latter never uses a choice.
function draw(seed,scope,key){
 let h=2166136261;
 for(const c of JSON.stringify([seed,scope,key]))h=Math.imul(h^c.charCodeAt(0),16777619);
 h=Math.imul(h^(h>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return (h^(h>>>16))>>>0;
}
function stage(n,ms,open){
 need(int(n,1,10000)&&int(ms,1,86_400_000),'unverified processing facility');
 const lanes=Array(n).fill(open); // min heap; result order is unaffected by equal clocks.
 return at=>{
  let current=Math.max(at,lanes[0])+ms;need(int(current),'queue clock overflow');
  let p=0;
  for(;;){
   const l=p*2+1,r=l+1;
   if(l>=n)break;
   const next=r<n&&lanes[r]<lanes[l]?r:l;
   if(lanes[next]>=current)break;
   lanes[p]=lanes[next];p=next;
  }
  lanes[p]=current;
  return current;
 };
}
const finishOrder=(a,b)=>a.at-b.at||a.tie-b.tie||ordered(a.privateKey,b.privateKey);

function validated(input){
 const {station,opensAt,closesAt,seed,optionIds,stationKit}=input;
 need(id(station)&&id(seed)&&int(opensAt)&&int(closesAt,opensAt+1),'station planning basis');
 need(Array.isArray(optionIds)&&optionIds.length>=2&&optionIds.every(id)&&new Set(optionIds).size===optionIds.length,'official options');
 const facilities=[stationKit?.checkIn,stationKit?.mark,stationKit?.deposit];
 for(const f of facilities)need(int(f?.lanes,1,10000)&&int(f?.serviceMs,1,86_400_000),'unverified processing facility');
 const limit=facilities[0].lanes*Math.floor((closesAt-opensAt-1)/facilities[0].serviceMs);
 need(int(limit),'candidate frontier exceeds supported size');return {facilities,opts:new Set(optionIds),limit};
}
function evidenceOrder(a,b){return a.at-b.at||a.tie-b.tie||ordered(a.queueKey,b.queueKey);}
function receipt(seed,subject){
 // This is an internal contest-local opaque key, not a public anonymity proof.
 // The private receipt seed must be non-public and independent of ballot option.
 const a=draw(seed,'frontier-key-1',subject),b=draw(seed,'frontier-key-2',subject),c=draw(seed,'frontier-key-3',subject);
 return [a,b,c].map(x=>x.toString(16).padStart(8,'0')).join('');
}
export function createPrivateStationFrontier(input){
 const spec=validated(input),seen=new Set(),best=[];
 let registered=0,unwilling=0,missedTravel=0,arrived=0;
 function keep(e){
  if(!spec.limit)return;
  if(best.length===spec.limit&&evidenceOrder(e,best[0])>=0)return;
  let i;
  if(best.length<spec.limit){
   i=best.length;best.push(e);
   while(i>0){const p=(i-1)>>1;if(evidenceOrder(best[p],e)>=0)break;best[i]=best[p];i=p;}best[i]=e;
  }else{
   i=0;
   for(;;){const l=2*i+1,r=l+1;if(l>=best.length)break;
    const c=r<best.length&&evidenceOrder(best[r],best[l])>0?r:l;
    if(evidenceOrder(best[c],e)<=0)break;best[i]=best[c];i=c;}best[i]=e;
  }
 }
 return {visit(e){
  need(id(e.privateKey)&&!seen.has(e.privateKey)&&int(e.willingnessBp,0,10000)&&spec.opts.has(e.optionId),'invalid or repeated NPC ballot basis');
  need([e.notifiedAt,e.freeAt,e.responseMs,e.travelMs].every(x=>int(x)),'NPC awareness/travel data missing');
  seen.add(e.privateKey);registered++;
  if(draw(input.seed,'willingness',e.privateKey)*10000>=e.willingnessBp*4294967296){unwilling++;return;}
  const at=Math.max(e.notifiedAt,e.freeAt)+e.responseMs+e.travelMs;
  need(int(at),'NPC arrival outside clock');
  if(at>=input.closesAt){missedTravel++;return;}
  arrived++;
  keep({queueKey:receipt(input.seed,e.privateKey),at,optionId:e.optionId,tie:draw(input.seed,'tie-at:'+input.station,e.privateKey)});
 },snapshot(){return {station:input.station,registered,unwilling,missedTravel,arrived,frontier:[...best].sort(evidenceOrder)};}};
}
// Call on verified disjoint roster pieces only; a frontier never replaces source
// membership proofs. Trimming is exact because check-in can finish at most K times.
export function joinPrivateStationFrontiers(input,pieces){
 const {station,opensAt,closesAt,optionIds}=input;
 const spec=validated(input),seen=new Set();let registered=0,unwilling=0,missedTravel=0,arrived=0;
 let pending=[];
 for(const p of pieces){
  need(p?.station===station&&[p.registered,p.unwilling,p.missedTravel,p.arrived].every(x=>int(x))&&
   p.registered===p.unwilling+p.missedTravel+p.arrived&&Array.isArray(p.frontier)&&p.frontier.length===Math.min(p.arrived,spec.limit),'unverified station frontier');
  for(const e of p.frontier){
   need(typeof e.queueKey==='string'&&/^[0-9a-f]{24}$/.test(e.queueKey)&&!seen.has(e.queueKey)&&int(e.at,0,closesAt-1)&&int(e.tie,0,4294967295)&&spec.opts.has(e.optionId),'invalid private arrival receipt');
   seen.add(e.queueKey);
  }
  registered+=p.registered;unwilling+=p.unwilling;missedTravel+=p.missedTravel;arrived+=p.arrived;
  pending.push(...p.frontier);
  pending.sort(evidenceOrder);
  if(pending.length>spec.limit)pending.length=spec.limit;
 }
 let batch=pending;
 for(const f of spec.facilities){
  const facility=stage(f.lanes,f.serviceMs,opensAt);batch.sort(evidenceOrder);
  const next=[];for(const e of batch){const at=facility(e.at);if(at<closesAt)next.push({...e,at});}
  batch=next;
 }
 batch.sort(evidenceOrder);
 const choices=Object.fromEntries(optionIds.map(x=>[x,0])),completions=[];
 for(const e of batch){
  choices[e.optionId]++;const last=completions.at(-1);if(last?.[0]===e.at)last[1]++;else completions.push([e.at,1]);
 }
 const processingMissed=arrived-batch.length;
 need(batch.length+processingMissed+missedTravel+unwilling===registered,'attendance does not reconcile');
 return {station,opensAt,closesAt,registered,completed:batch.length,completions,choices,privateAccounting:{unwilling,missedTravel,processingMissed}};
}
export function planPhysicalStation(input){
 need(Array.isArray(input?.electors),'station planning basis');
 const x=createPrivateStationFrontier(input);for(const e of input.electors)x.visit(e);
 return joinPrivateStationFrontiers(input,[x.snapshot()]);
}
// Public turnout can be calculated before close, without carrying votes or private diagnostics.
export function turnoutAt(plan,at){
 need(int(at),'authoritative minute');
 let cast=0;
 for(const [t,n] of plan.completions){if(t>at)break;cast+=n;}
 return {station:plan.station,registered:plan.registered,cast,turnout:plan.registered?cast/plan.registered:0};
}
export function stationOptionTotals(plan,{at,verified}){
 if(!verified||!int(at,plan.closesAt))return null;
 return {station:plan.station,choices:{...plan.choices},cast:plan.completed};
}

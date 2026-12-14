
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
export function planPhysicalStation({station,opensAt,closesAt,seed,optionIds,stationKit,electors}){
 need(id(station)&&id(seed)&&int(opensAt)&&int(closesAt,opensAt+1)&&Array.isArray(electors),'station planning basis');
 need(Array.isArray(optionIds)&&optionIds.length>=2&&optionIds.every(id)&&new Set(optionIds).size===optionIds.length,'official options');
 const opts=new Set(optionIds), seen=new Set(),arrivals=[];
 const stages=[stationKit?.checkIn,stationKit?.mark,stationKit?.deposit].map(s=>stage(s?.lanes,s?.serviceMs,opensAt));
 let unwilling=0,missedTravel=0;
 for(const e of electors){
  need(id(e.privateKey)&&!seen.has(e.privateKey)&&int(e.willingnessBp,0,10000)&&opts.has(e.optionId),'invalid or repeated NPC ballot basis');
  need([e.notifiedAt,e.freeAt,e.responseMs,e.travelMs].every(x=>int(x)),'NPC awareness/travel data missing');
  seen.add(e.privateKey);
  if(draw(seed,'willingness',e.privateKey)*10000>=e.willingnessBp*4294967296){unwilling++;continue;}
  const at=Math.max(e.notifiedAt,e.freeAt)+e.responseMs+e.travelMs;
  need(int(at),'NPC arrival outside clock');
  if(at>=closesAt){missedTravel++;continue;}
  arrivals.push({privateKey:e.privateKey,at,optionId:e.optionId,tie:draw(seed,'tie-at:'+station,e.privateKey)});
 }
 let batch=arrivals;
 for(const facility of stages){
  batch.sort(finishOrder);
  const next=[];
  for(const e of batch){const at=facility(e.at);if(at<closesAt)next.push({...e,at});}
  batch=next;
 }
 batch.sort(finishOrder);
 const processingMissed=arrivals.length-batch.length;
 const choices=Object.fromEntries(optionIds.map(x=>[x,0]));
 const completions=[];
 for(const e of batch){
  choices[e.optionId]++;
  const last=completions.at(-1);
  if(last?.[0]===e.at)last[1]++;else completions.push([e.at,1]);
 }
 need(batch.length+processingMissed+missedTravel+unwilling===electors.length,'attendance does not reconcile');
 return {station,opensAt,closesAt,registered:electors.length,completed:batch.length,completions,choices,privateAccounting:{unwilling,missedTravel,processingMissed}};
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

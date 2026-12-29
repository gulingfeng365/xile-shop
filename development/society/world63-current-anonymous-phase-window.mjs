// Read-only visual-phase inspection. Exact buildPhasePlan from #1654
// current-phase-owner.mjs SHA256 f5847a86900a62379e3c2512f87fc46a176de4b0be62d883b135035b9b1a5312.
// Original roster constants/functions pinned against official original-roster
// SHA256 83b7469eb3ee29f28e691fd5dc943347358d5a17500670a51d00b9a73beaff04.
// This reconstructs a selected anonymous model interval, never an actual trip.
const dayMs=86400000,minMs=60000,assert=(ok,why)=>{if(!ok)throw Error(why)},N=x=>Number.isSafeInteger(x)&&x>=0;
const child=1,senior=2,resting=(g,e,i)=>(g+e+i)%7===0;
const entryStatus=(g,e,i)=>{const t=Math.imul(g+e,2654435761)>>>0;return t%17===0&&i<=7+(t>>>10)%84?6:t%19===0?7:0};
function buildPhasePlan({d,book,child,senior,resting,entryStatus,routeFor,epoch,openingWorldMs,first=0,count=d.population-first}){
 assert(N(first)&&N(count)&&count>0&&first+count<=d.population,'range');
 const origin=d.ordinalFirst??0;
 assert(N(epoch)&&N(openingWorldMs)&&openingWorldMs>=epoch,'phase policy anchor required');
 const mix=i=>Math.imul(i+origin,2654435761)>>>0;
 const oldPhase=(i,day,minute,route)=>{
  const f=book.flags[i],rank=book.assignment[i],daytime=minute>=480&&minute<960;
  if(f&child)return daytime?5:0;
  if(f&senior)return daytime?7:0;
  if(rank<0){if(!daytime)return 0;const x=entryStatus(i,origin,day);return x===6?5:x===7?8:6}
  if(resting(origin,i,day))return daytime?4:0;
  if(!route.reachable)return minute>=route.start&&minute<route.end?9:0;
  if(minute<route.depart||minute>=route.arrive)return 0;
  if(minute<route.start)return 1;
  if(minute<route.end)return 2;
  return 3;
 };
 return {population:count,first,policy:'current-phase-v3-staggered-planned-activities',forEach(fn){let local=0,end=d.places[0].population;for(let i=first;i<first+count;i++){
  while(i>=end){local++;end+=d.places[local].population}
  const rank=book.assignment[i],f=book.flags[i],h=mix(i),route=rank<0||(f&(child|senior))?null:routeFor(book,local,rank,i,false);
  const activation=openingWorldMs+(15+h%106)*minMs;
  // The v2 policy is explicitly modelled, not a measured actual arrival.
  // Stable person-specific time bands avoid all-city synchronized departures.
  const school=[450+h%75,480+h%75,900+(h>>>8)%180,930+(h>>>8)%180];
  const elder=[540+h%360,560+h%360,620+h%360,645+h%360];
  const seek=[510+h%180,540+h%180,870+(h>>>9)%180,900+(h>>>9)%180];
  const sector=rank<0?-1:book.sector[rank],shift=h%10;
  // Model job schedule version: office/education day shifts; health, public safety,
  // logistics and hospitality have staggered 8-hour evening/overnight shift plans.
  // No attendance or salary is authorized by these times.
  let workStart=450+h%151,workLength=480;
  if([1,4,8].includes(sector))workStart=(shift<4?360:shift<8?780:1260)+(h>>>6)%46;
  else if([6,7,11].includes(sector))workStart=(shift<5?420:shift<9?780:1080)+(h>>>6)%61;
  else if(sector===10){workStart=330+(h>>>6)%121;workLength=420}
  const walk=route?.reachable?route.walkMinutes:0;
  const workWindow=[workStart-walk,workStart,workStart+workLength,workStart+workLength+walk];
  const workPhase=(day,m)=>{
   for(const [d,t] of [[day-1,m+1440],[day,m],[day+1,m-1440]]){
    if(d<1||resting(origin,i,d)||t<workWindow[0]||t>=workWindow[3])continue;
    if(!route.reachable)return t>=workWindow[1]&&t<workWindow[2]?9:0;
    return t<workWindow[1]?1:t<workWindow[2]?2:3;
   }
   return 0;
  };
  const outStart=Math.max(960+(h>>>13)%180,workWindow[3]%1440)+10+h%30;
  const outing=[outStart,outStart+15,outStart+45+(h>>>8)%60,outStart+70+(h>>>8)%60].map(m=>Math.min(m,1430));
  const leisure=[960+h%180,975+h%180,1035+h%180,1060+h%180];
  const activity=(day,m,t)=>{
   if(t<activation)return oldPhase(i,day,m,route);
   const interval=(r,k)=>m>=r[0]&&m<r[3]?(m<r[1]?1:m<r[2]?k:3):0;
   if(f&child)return interval(school,5)||((h+day)%3!==0?interval(leisure,11):0);
   if(f&senior)return ((h+day)%3!==0?interval(elder,11):0)||((h+day)%7===0?interval(leisure,10):0);
   if(rank<0){
    const status=entryStatus(i,origin,day),target=status===6?5:status===7?11:6;
    return ((h+day)%7!==0?interval(seek,target):0)||((h+day)%3===0?interval(outing,10):interval(leisure,11));
   }
   const work=workPhase(day,m);
   if(work!==0)return work;
   if(resting(origin,i,day))return (h+day)%3===0?interval(elder,10)||interval(leisure,11):interval(elder,11)||interval(outing,10);
   return (h+day)%4===0?interval(outing,10):(h+day)%4===1?interval(outing,11):0;
  };
  fn(i-first,activity,[480,960,route?.depart,route?.start,route?.end,route?.arrive,...school,...elder,...seek,...outing,...leisure,...workWindow.map(x=>(x+1440)%1440)],activation);
 }}};
}

const phaseTargets=new Map([[2,'work'],[5,'education'],[6,'job-search'],[10,'shopping'],[11,'leisure']]);
// Only phase 1/3 travel in the sealed byte is eligible. Inspect exactly the
// original policy's surrounding activity boundaries incl. midnight/activation;
// if the phase differs, there is no valid visual candidate.
function inspectWindow({ordinal,flag,sector,route,phase,target,epoch,openingWorldMs},shop=false){
 if(!N(ordinal)||ordinal<1||ordinal>25000000||!N(flag)||flag>15||!(sector===255||N(sector)&&sector<12)||!(shop?[1,10,3]:[1,3]).includes(phase)||!N(target)||!N(epoch)||!N(openingWorldMs)||target<=openingWorldMs||openingWorldMs<epoch||target<epoch)return null;
 if(sector!==255&&!(flag&(child|senior))&&(!route||typeof route.reachable!=='boolean'||(route.reachable?['depart','start','end','arrive','walkMinutes'].some(k=>!Number.isSafeInteger(route[k])):!Number.isSafeInteger(route.walkMinutes)||['depart','start','end','arrive'].some(k=>route[k]!==null&&!Number.isSafeInteger(route[k])))))return null;
 let window=null;
 try{
  const plan=buildPhasePlan({d:{population:1,ordinalFirst:ordinal,places:[{population:1}]},book:{flags:[flag],assignment:[sector===255?-1:0],sector:[sector]},child,senior,resting,entryStatus,routeFor:()=>route,epoch,openingWorldMs});
  plan.forEach((_idx,activity,boundaries,activation)=>{
   const phaseAt=t=>{const rel=t-epoch,day=Math.floor(rel/dayMs)+1,m=Math.floor((rel%dayMs)/minMs);return rel>=0?activity(day,m,t):null};
   if(phaseAt(target)!==phase)return;
   const today=Math.floor((target-epoch)/dayMs),edges=new Set([activation]);
   for(let offset=-1;offset<=2;offset++){
    const base=epoch+(today+offset)*dayMs;edges.add(base);
    for(const v of boundaries)if(Number.isFinite(v)&&v>=0&&v<=1440)edges.add(base+Math.ceil(v)*minMs);
   }
   const sorted=[...edges].filter(t=>t>=epoch).sort((a,b)=>a-b);
   let start=null,end=null;
   for(let i=sorted.length-1;i>=0;i--){const x=sorted[i];if(x<=target&&phaseAt(x-1)!==phase&&phaseAt(x)===phase){start=x;break}}
   for(const x of sorted)if(x>target&&phaseAt(x)!==phase){end=x;break}
   if(start===null||end===null||end<=start||end-start>4*3600000)return;
   if(shop){
    const entered=phase===10?start:phase===1?end:sorted.findLast(x=>x<start&&phaseAt(x-1)!==10&&phaseAt(x)===10);
    if(!N(entered)||phaseAt(entered-1)!==1||phaseAt(entered)!==10)return;
    const left=sorted.find(x=>x>entered&&phaseAt(x)!==10);
    if(!N(left)||left-entered>4*3600000||phaseAt(left-1)!==10||phaseAt(left)!==3||
       (phase===3&&left!==start))return;
    window={kind:'sealed-model-shopping-window-v1',enteredWorldMs:entered,leftWorldMs:left,
      modelOnly:true,confirmedVisit:false,formalPurchase:false};
    return;
   }
   const destinationPhase=phase===1?phaseAt(end):phaseAt(start-1),intent=phaseTargets.get(destinationPhase);
   if(!intent)return;
   window={direction:phase===1?'outbound':'return',intent,sector:sector===255?null:sector,startWorldMs:start,endWorldMs:end,asOfWorldMs:target};
  });
 }catch{return null}
 return window;
}

export const inspectSealedTravelWindow=input=>inspectWindow(input);
// Model phase 1 → 10 → 3 only; neither an eyewitness report nor a purchase.
export const inspectSealedShopWindow=input=>inspectWindow(input,true);

// Server-only phase prediction, not sealed presence. Caller first verifies the
// original frame/descriptor digests and shares neither ordinal nor future state.
// Allow at most one hour between reads even if the source missed more seals.
export function forecastAnonymousPhase({ordinal,flag,sector,route,phase,target,epoch,openingWorldMs},worldMs){
 if(!N(worldMs)||!N(target)||worldMs<=target||worldMs-target>3600000)return null;
 if(!N(ordinal)||ordinal<1||ordinal>25000000||!N(flag)||flag>15||!(sector===255||N(sector)&&sector<12)||(!N(phase)||phase>11)||!N(target)||!N(epoch)||!N(openingWorldMs)||target<=openingWorldMs||openingWorldMs<epoch||target<epoch)return null;
 if(sector!==255&&!(flag&(child|senior))&&(!route||typeof route.reachable!=='boolean'||(route.reachable?['depart','start','end','arrive','walkMinutes'].some(k=>!Number.isSafeInteger(route[k])):!Number.isSafeInteger(route.walkMinutes)||['depart','start','end','arrive'].some(k=>route[k]!==null&&!Number.isSafeInteger(route[k])))))return null;
 let observed=null;
 try{
  const plan=buildPhasePlan({d:{population:1,ordinalFirst:ordinal,places:[{population:1}]},book:{flags:[flag],assignment:[sector===255?-1:0],sector:[sector]},child,senior,resting,entryStatus,routeFor:()=>route,epoch,openingWorldMs});
  plan.forEach((_idx,activity,boundaries,activation)=>{
   const phaseAt=t=>{const rel=t-epoch,day=Math.floor(rel/dayMs)+1,m=Math.floor((rel%dayMs)/minMs);return rel>=0?activity(day,m,t):null};
   if(phaseAt(target)!==phase)return;
   observed=phaseAt(worldMs);
  });
 }catch{return null}
 return N(observed)&&observed<12?observed:null;
}

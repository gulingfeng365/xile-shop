// Latest sealed anonymous activity -> bounded local visual plan. Not an actor
// authority. No SQL writes, no lane-head mutation, no formal identity creation.
import {verifiedModelRouteSegments,readBoundedModelRoute} from '../../site/city2d-anonymous-route-segments.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {inspectSealedTravelWindow,inspectSealedShopWindow,inspectSealedShopReturnWindow} from './world63-current-anonymous-phase-window.mjs';
export const anonymousCurrentStreetAuthority=Symbol('authenticated anonymous current street projection');
export const ANON_STREET_PIN=Object.freeze({manifestHash:'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd',sourceRoot:'a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',sourceKernel:'163849c9ec42f9432bee7b2a3bc369534042f2f59d55a0e83743c4453eb02f2e',plannerHash:'4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831',epochId:'national-initial-world.formal.v2',epochAt:1802479753842,openingWorldMs:1805043030409,openingPrefix:'current-opening/v6590/4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831/'});
export const ANON_STREET_CAPS=Object.freeze({visibleTiles:6,lanes:3,perTile:2,plans:8,probesPerTile:256,routeAttempts:8,pathPoints:64,liveLagMs:300000,radius:1500});
const P=ANON_STREET_PIN,C=ANON_STREET_CAPS,enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const N=(n,m=0)=>Number.isSafeInteger(n)&&n>=m,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const assert=(v,m)=>{if(!v)throw Error(m)},sum=a=>a.reduce((x,y)=>x+y,0),eq=(a,b,k)=>!!a&&!!b&&k.every(x=>a[x]===b[x]),parse=b=>JSON.parse(dec.decode(b));
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
const index=new Map(populationIndexInfo().districts.map(d=>[d.district,d]));
const counts=(a,n,k=12)=>Array.isArray(a)&&a.length===k&&a.every(x=>N(x)&&x<=n)&&sum(a)===n;
const positiveArray=(a,len)=>Array.isArray(a)&&a.length===len&&a.every(x=>N(x));
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const normal=(mode,scope)=>({source:'anonymous-current-street-scene-v1',available:false,mode,district:scope?.district??null,modelOnly:true,formalPresence:false,formalWrites:0,addedPopulation:0,actualAttendance:null,actualPositions:null,plans:[]});
const nope=(mode,scope,reason)=>({...normal(mode,scope),reason});
const validScope=s=>s&&s.epochId===P.epochId&&s.epochAt===P.epochAt&&N(s.worldMs,P.openingWorldMs)&&N(s.worldVersion,1)&&N(s.topologyRevision)&&index.has(s.district);
const headFields=['kind','manifestHash','target','sequence','digest','modelOnly'];
const prefix='current-phase-v3/'+P.manifestHash+'/wide-v1/',sourcePrefix='national-life-inputs/'+P.sourceRoot+'/';
// Cache immutable content only, bounded by explicit object count; the national
// head is never cached across requests. No actor/identity/viewport data cached.
const states=new WeakMap(),candidateOrdinals=new WeakMap();
function state(archive,input){let x=states.get(archive);if(!x||x.input!==input){x={input,static:null,nations:new Map(),districts:new Map(),places:new Map(),frames:new Map(),descriptors:new Map()};states.set(archive,x)}return x}
function bounded(cache,key,v,max){if(cache.size>=max)cache.delete(cache.keys().next().value);cache.set(key,v);return v}
async function bytes(bucket,key,max){const o=await bucket.get(key);assert(o&&N(o.size,1)&&o.size<=max,'object missing/bound');const b=new Uint8Array(await o.arrayBuffer());assert(b.length===o.size,'object incomplete');return b}
async function object(bucket,key,max){return parse(await bytes(bucket,key,max))}
async function checkedObject(bucket,key,digest,max){const b=await bytes(bucket,key,max);assert(await sha(b)===digest,'object digest');return parse(b)}
async function gunzipBounded(b,max){
 const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),raw=new Uint8Array(max);let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;assert(n+value.length<=max,'gzip overflow');raw.set(value,n);n+=value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 return raw.subarray(0,n)
}
async function readStatics(archive,input,st){
 if(st.static)return st.static;
 const [m,c]=await Promise.all([object(archive,P.openingPrefix+'manifest.json',100000),checkedObject(input,sourcePrefix+'catalogue.json',P.sourceRoot,524288)]);
 const {manifestHash,...body}=m;assert(manifestHash===P.manifestHash&&await sha(enc.encode(JSON.stringify(body)))===manifestHash,'opening manifest');
 assert(m.kind==='national-current-model-opening-manifest-v1'&&m.complete===true&&m.modelOnly===true&&m.formalWrites===0&&m.executedEvents===0&&m.priorHistoryReplayed===false&&m.sourceRoot===P.sourceRoot&&m.sourceKernel===P.sourceKernel&&m.plannerHash===P.plannerHash&&m.anchor?.[0]===P.epochId&&m.anchor?.[1]===P.epochAt&&m.anchor?.[3]===P.openingWorldMs&&m.entries?.length===296,'opening anchor');
 assert(c.format==='national-life-source-v2'&&c.kernelSha===P.sourceKernel&&c.policy==='c38-local-day-v17'&&c.rows?.length===296,'source catalogue');
 const rows=new Map();for(let i=0;i<296;i++){const r=c.rows[i],e=m.entries[i],d=index.get(r.district);assert(d&&!rows.has(r.district)&&r.district===e.district&&r.city===d.city&&r.population===d.population&&r.ordinalFirst===d.ordinalFirst&&r.ordinalLast===d.ordinalLast&&r.population===e.people&&H(r.digest)&&H(e.sha),'canonical model ordinal');rows.set(r.district,{...d,source:r.digest,openingSha:e.sha,settlements:r.settlements})}
 assert(rows.size===296&&sum([...rows.values()].map(r=>r.population))===25000000,'national roster');
 return st.static=rows
}
async function readSourcePlaces(input,st,row){
 if(st.places.has(row.source))return st.places.get(row.source);
 const s=await checkedObject(input,sourcePrefix+'districts/'+row.district+'.json',row.source,4194304),d=s.d;
 assert(d?.district===row.district&&d.city===row.city&&d.population===row.population&&d.places?.length===row.settlements&&Array.isArray(d.roads),'source district');
 let offset=0;const ids=new Set(),out=[];for(const p of d.places){assert(S(p.id)&&!ids.has(p.id)&&p.districtId===row.district&&N(p.population,1)&&xy(p.center)&&Number.isFinite(p.areaKm2)&&p.areaKm2>0,'source place');ids.add(p.id);out.push(Object.freeze({id:p.id,kind:p.kind,center:Object.freeze(p.center.slice()),areaKm2:p.areaKm2,population:p.population,first:offset,last:offset+p.population}));offset+=p.population}
 assert(offset===row.population,'source place total');return bounded(st.places,row.source,Object.freeze(out),4)
}
const validHead=(h,s)=>h?.kind==='anonymous-current-national-head-v3'&&h.manifestHash===P.manifestHash&&N(h.target,P.openingWorldMs+1)&&h.target<=s.worldMs&&N(h.sequence,1)&&H(h.digest)&&h.modelOnly===true;
async function readSeals(archive,st,scope,h){
 assert(validHead(h,scope),'national head');
 let n=st.nations.get(h.digest);if(!n){n=await checkedObject(archive,prefix+'seals/'+h.target+'/national/'+h.digest+'.json',h.digest,131072);
  assert(n.kind==='anonymous-current-national-seal-v3'&&n.manifestHash===P.manifestHash&&eq(n,h,['target','sequence'])&&H(n.parent)&&n.population===25000000&&counts(n.counts,n.population)&&n.modelOnly===true&&n.formalWrites===0&&n.financialEvents===0&&n.districts?.length===296,'national seal');
  const ids=new Set();for(const r of n.districts){assert(Array.isArray(r)&&r.length===2&&index.has(r[0])&&!ids.has(r[0])&&H(r[1]),'district cover');ids.add(r[0])}bounded(st.nations,h.digest,n,2)}
 assert(eq(n,h,['target','sequence'])&&n.manifestHash===h.manifestHash,'cached national binding');
 const districtHash=n.districts.find(x=>x[0]===scope.district)?.[1];assert(H(districtHash),'district membership');
 let d=st.districts.get(districtHash);if(!d){d=await checkedObject(archive,prefix+'seals/'+h.target+'/'+scope.district+'/'+districtHash+'.json',districtHash,131072);const pop=index.get(scope.district).population;assert(d.kind==='anonymous-current-district-seal-v3'&&d.manifestHash===P.manifestHash&&d.district===scope.district&&d.target===h.target&&d.population===pop&&d.modelOnly===true&&d.formalWrites===0&&d.financialEvents===0&&counts(d.counts,pop)&&d.lanes?.length===Math.ceil(pop/65536)&&d.lanes.every((r,i)=>Array.isArray(r)&&r.length===4&&r[0]===i*65536&&r[1]===Math.min(65536,pop-r[0])&&N(r[2],1)&&H(r[3]))&&d.counts.every((x,i)=>x<=n.counts[i]),'district seal');bounded(st.districts,districtHash,d,8)}
 assert(d.district===scope.district&&d.target===h.target&&d.manifestHash===h.manifestHash,'cached district binding');return {h,d,n,districtHash}
}
function frameParts(b,count,width=1){
 assert(b instanceof Uint8Array&&b.length>=8&&b.length<=count*width+65536,'frame bound');
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),n=v.getUint32(0,true),off=Math.ceil((4+n)/8)*8;
 assert(n>0&&n<=65528&&off+count*width===b.length,'frame size');return {meta:parse(b.subarray(4,4+n)),body:b.subarray(off)}
}
// Immutable sealed lane tuple pins original raw or gzip bytes, not a mutable
// lane head. Codec detection is bounded and digest is always stored-byte SHA.
async function readFrame(archive,st,row,seal,lane){
 const [first,count,sequence,digest]=lane,key=row.district+'/'+first+'/'+digest;
 if(st.frames.has(key))return st.frames.get(key);
 const stored=await bytes(archive,prefix+key+'.phase',count+65536);assert(await sha(stored)===digest,'sealed frame digest');
 const raw=stored[0]===31&&stored[1]===139?await gunzipBounded(stored,count+65536):stored,{meta:m,body}=frameParts(raw,count);
 assert(m.kind==='current-phase-frame-v1'&&m.manifestHash===P.manifestHash&&m.district===row.district&&m.openingSha===row.openingSha&&m.first===first&&m.count===count&&m.policy==='current-phase-v3-staggered-planned-activities'&&m.sequence===sequence&&m.through===seal.h.target&&N(m.from,P.openingWorldMs)&&m.through>m.from&&m.through-m.from<=14400000&&H(m.parent)&&m.formal===false&&m.modelOnly===true&&m.financialEvents===0&&counts(m.counts,count)&&positiveArray(m.personMs,12)&&sum(m.personMs)===count*(m.through-m.from)&&positiveArray(m.transitions,144),'sealed frame metadata');
 const totals=Array(12).fill(0);for(const p of body){assert(p<12,'phase range');totals[p]++}assert(totals.every((v,i)=>v===m.counts[i])&&m.counts.every((v,i)=>v<=seal.d.counts[i]),'sealed phase totals');
 return bounded(st.frames,key,Object.freeze({phase:body,meta:m}),8)
}
async function readDescriptor(archive,st,row,lane){
 const [first,count]=lane,key=row.district+'/'+first,stem=prefix+'plan-cache-v1/'+key+'/';
 const h=await object(archive,stem+'head.json',4096);
 assert(h.kind==='anonymous-current-phase-descriptor-v1'&&h.source===row.source&&h.openingSha===row.openingSha&&h.first===first&&h.count===count&&H(h.sha)&&N(h.bytes,1)&&h.bytes<=count*14+8192,'descriptor head');
 if(st.descriptors.has(h.sha))return st.descriptors.get(h.sha);
 const z=await bytes(archive,stem+h.sha+'.gz',count*14+8192);assert(z.length===h.bytes&&await sha(z)===h.sha,'descriptor digest');
 const raw=await gunzipBounded(z,count*14+8192),{meta:m,body}=frameParts(raw,count,14);
 assert(m.kind==='anonymous-current-phase-descriptor-v1'&&m.source===row.source&&m.openingSha===row.openingSha&&H(m.staticProof)&&m.district===row.district&&m.first===first&&m.count===count&&m.ordinalFirst===row.ordinalFirst,'descriptor metadata');
 const view=new DataView(body.buffer,body.byteOffset,body.byteLength),value=i=>{if(!N(i)||i>=count)return null;const p=i*14,flag=view.getUint8(p),sector=view.getUint8(p+1),openingPhase=view.getUint8(p+2),reachable=view.getUint8(p+3),unsign=k=>{const v=view.getInt16(p+4+2*k,true);return v===-32768?null:v};if(flag>15||!(sector===255||sector<12)||openingPhase>=10||reachable>1)return null;return {flag,sector,route:{reachable:reachable===1,depart:unsign(0),start:unsign(1),end:unsign(2),arrive:unsign(3),walkMinutes:unsign(4)}}};
 return bounded(st.descriptors,h.sha,Object.freeze({value}),4)
}
function samplePoints(points,window,t,segments){
 const geom=readBoundedModelRoute(points,segments);if(!geom)return null;const {len:lengths,total}=geom;
 const f=(t-window.startWorldMs)/(window.endWorldMs-window.startWorldMs),cursor=(window.direction==='return'?1-f:f)*total;if(!(f>=0&&f<1))return null;
 const i=Math.max(1,lengths.findIndex((x,k)=>k>0&&x>=cursor)),a=points[i-1],b=points[i],g=(cursor-lengths[i-1])/(lengths[i]-lengths[i-1]||1);return [a[0]+(b[0]-a[0])*g,a[1]+(b[1]-a[1])*g]
}
function rangeFor(origin,place){
 // Stable non-overlapping model ordinal partitions across the original place
 // envelope's real-map tile grid, independent of observer, time and camera.
 if(!origin||origin.placeId!==place.id||!N(origin.index)||!N(origin.count,1)||origin.index>=origin.count||!S(origin.tileKey)&&!N(origin.tileKey))return null;
 // Surveyed built-city tiles and the original public envelope grid are
 // disjoint sampling partitions of the SAME original place: even place-local
 // rank only to the surveyed settlement slot, odd only to the public grid.
 // This is an explicit visual sample, not a claimed population density.
 const parity=origin.partition==='surveyed-even-v2'?0:origin.partition==='public-odd-v2'?1:origin.partition==='public-only-v1'?null:undefined;
 if(parity===undefined)return null;
 const total=parity===null?place.population:Math.floor((place.population+1-parity)/2);
 const a=Math.floor(total*origin.index/origin.count),b=Math.floor(total*(origin.index+1)/origin.count);
 const slot=origin.partition==='surveyed-even-v2'?origin.slot:0,slots=origin.partition==='surveyed-even-v2'?origin.slots:1;
 if(!N(slot)||!N(slots,1)||slot>=slots)return null;
 const lo=a+Math.floor((b-a)*slot/slots),hi=a+Math.floor((b-a)*(slot+1)/slots);
 return lo<hi?{lo,hi,base:place.first+(parity??0),stride:parity===null?1:2}:null
}
const gcd=(a,b)=>{while(b){const t=a%b;a=b;b=t}return a};
function probes(range,key){const n=range.hi-range.lo,seed=hash(key),start=seed%n;let step=1+(hash(key+'/stride')%Math.max(1,n));while(gcd(step,n)!==1)step=step%n+1;return Array.from({length:Math.min(n,C.probesPerTile)},(_,i)=>range.base+range.stride*(range.lo+(start+i*step)%n))}
export function createCurrentAnonymousStreetReader({archive,input,enabled=()=>false,includeRetailWindows=false,enableVerifiedRouteSegments=false,includeVerifiedShopReturn=false,prefetchVerifiedShopReturn=false,prefetchVerifiedShopArrival=false}={}){
 return Object.freeze({async read({scope,mode,observer,geometry,deadline=Date.now()+6000}={},authority){
  if(authority!==anonymousCurrentStreetAuthority||!N(deadline,Date.now()+1)||enabled()!==true||!validScope(scope)||!['live-v1','historical-v1'].includes(mode)||!xy(observer?.position)||observer.room!=='street'||observer.city!==index.get(scope.district).city||!archive?.get||!input?.get||typeof geometry?.origins!=='function'||typeof geometry?.route!=='function'||typeof geometry?.sampleLegal!=='function')return nope(mode,scope,'not-authorized');
  try{
   const st=state(archive,input),h=await object(archive,prefix+'seals/national-head.json',16384);assert(validHead(h,scope),'national head');const lag=scope.worldMs-h.target;
   if(mode==='live-v1'&&lag>C.liveLagMs)return nope(mode,scope,'sealed-model-stale');
   const seal=await readSeals(archive,st,scope,h);if(Date.now()>=deadline)return nope(mode,scope,'projection-deadline');
   const statics=await readStatics(archive,input,st),row=statics.get(scope.district),places=await readSourcePlaces(input,st,row),byPlace=new Map(places.map(p=>[p.id,p]));
   if(Date.now()>=deadline)return nope(mode,scope,'projection-deadline');const origins=geometry.origins(places);assert(Array.isArray(origins)&&origins.length<=C.visibleTiles,'origin budget');
   const usedLanes=new Map(),selected=new Set(),plans=[],retailStays=[],ordinals=new Map(),pendingReturns=[],pendingArrivals=[],tileCounts=new Map();let checked=0,phaseMatches=0,windowMatches=0,routeAttempts=0,workOmitted=0;
   const sampleAt=mode==='historical-v1'?seal.h.target:scope.worldMs;
   // This field belongs to the already authenticated map owner, not to the
   // public request. Scope only indoor reads to their actual measured venue.
   const retailVenue=includeRetailWindows===true&&mode==='live-v1'&&observer.surface==='retail-floor'&&S(observer.venue)?observer.venue:null;
   // An explicitly scoped live street may project only the adjacent
   // verifiable return after a sealed shopping phase. Before its actual
   // boundary it remains indoors; history and all other callers are unchanged.
   const retailReturn=includeVerifiedShopReturn===true&&mode==='live-v1'&&observer.surface==='street';
   // Reserve no candidate slot or route computation for future activity
   // until every ordinary immediately visible trip has had its usual chance.
   // At most one already-proven adjacent shop return can use spare budget.
   const prefetchReturn=retailReturn&&prefetchVerifiedShopReturn===true;
   const prefetchArrival=retailVenue!==null&&prefetchVerifiedShopArrival===true;
   function verifiedRoute(o,place,ordinal,win,stay,when){
    const r=geometry.route(o,place,ordinal,win,()=>{if(routeAttempts>=C.routeAttempts||Date.now()>=deadline)return false;routeAttempts++;return true},retailVenue);
    if(!r||retailVenue!==null&&r.destinationVenue!==retailVenue||!Array.isArray(r.pathPoints)||r.pathPoints.length<2||r.pathPoints.length>C.pathPoints||!r.pathPoints.every(xy)||!S(r.destinationVenue)||!S(r.destinationName)||r.routeProof!=='verified-public-walk-no-car-lane-v1')return null;
    const partition=enableVerifiedRouteSegments===true&&geometry.routeBudget==='verified-segments-v1'?verifiedModelRouteSegments(r.pathPoints):null;
    const segments=partition?.length>1?partition:undefined;
    if(!stay&&!readBoundedModelRoute(r.pathPoints,segments))return null;
    const sample=stay||retailVenue!==null?r.pathPoints.at(-1):samplePoints(r.pathPoints,win,when,segments);
    return sample&&geometry.sampleLegal(sample)?{r,segments}:null;
   }
   function planDTO(id,o,place,win,shop,returnFromShop,r,segments,arrival=false){
    return {source:'anonymous-current-sealed-street-plan-v1',modelId:id,mode,district:scope.district,city:row.city,epochId:scope.epochId,epochAt:scope.epochAt,topologyRevision:scope.topologyRevision,sealSequence:seal.h.sequence,sealAsOfWorldMs:seal.h.target,sourcePlace:place.id,direction:win.direction,intent:win.intent,startWorldMs:win.startWorldMs,endWorldMs:win.endWorldMs,pathPoints:r.pathPoints,...(segments?{routeSegments:segments}:{}),destination:{venue:r.destinationVenue,name:r.destinationName,confirmedVisit:false},origin:{type:'住宅片区公共步行点',confirmedHome:false},...(shop?{retailWindow:shop}:{}),...(returnFromShop?{transitionProof:'sealed-shop-phase10-return-v1'}:{}),...(arrival?{retailPrefetchProof:'sealed-shop-phase1-arrival-v1'}:{}),cosmetic:r.cosmetic,routeProof:r.routeProof,samplingPartition:o.partition,formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,interactable:false,solid:false};
   }
   for(const o of origins){
    if(plans.length+retailStays.length>=C.plans||routeAttempts>=C.routeAttempts||Date.now()>=deadline)break;
    const place=byPlace.get(o.placeId),range=place&&rangeFor(o,place);if(!range)continue;
    let tileN=0;
    for(const offset of probes(range,row.district+'/'+place.id+'/'+o.index+'/'+o.count+(o.partition==='public-only-v1'?'':'/'+o.partition+'/'+o.slot+'/'+o.slots))){
     if(tileN>=C.perTile||plans.length+retailStays.length>=C.plans||routeAttempts>=C.routeAttempts||Date.now()>=deadline)break;
     const li=Math.floor(offset/65536);let pair=usedLanes.get(li);
     // A recovered local-source candidate may only reuse the exact
     // original lane/frame and plan descriptor already authenticated in
     // this request. It never triggers an additional archive GET or
     // displaces a normal origin's original three-lane budget.
     if(o.recoveryCandidate===true&&(!pair||!pair.desc))continue;
     if(!pair){if(usedLanes.size>=C.lanes)continue;const lane=seal.d.lanes[li];if(!lane)continue;
      pair={lane,frame:await readFrame(archive,st,row,seal,lane),desc:null};usedLanes.set(li,pair)}
     checked++;const i=offset-pair.lane[0],phase=pair.frame.phase[i];if(phase!==1&&phase!==3&&!((includeRetailWindows===true&&mode==='live-v1'||retailReturn)&&phase===10))continue;phaseMatches++;
     if(Date.now()>=deadline)break;if(!pair.desc)pair.desc=await readDescriptor(archive,st,row,pair.lane);if(Date.now()>=deadline)break;
     const desc=pair.desc.value(i),ordinal=row.ordinalFirst+offset;if(!desc||selected.has(ordinal))continue;
     const phaseInput={ordinal,...desc,phase,target:seal.h.target,epoch:P.epochAt,openingWorldMs:P.openingWorldMs};
     const returnFromShop=phase===10&&retailReturn?inspectSealedShopReturnWindow(phaseInput):null;
     const stay=phase===10&&!retailReturn?inspectSealedShopWindow(phaseInput):null;
     const win=returnFromShop??(stay?{intent:'shopping',startWorldMs:stay.enteredWorldMs,endWorldMs:stay.leftWorldMs}:inspectSealedTravelWindow(phaseInput));
     if(!win)continue;
     // The seal already proves this shopping phase and its deterministic
     // interval. On a fresh floor read, an outbound model may have just
     // crossed its *same* shop door since the seal. Its travel interval is
     // over, but its independently verified shopping interval is current.
     const shop=returnFromShop?.retailWindow??stay??(includeRetailWindows===true&&win.intent==='shopping'?inspectSealedShopWindow(phaseInput):null);
     if(retailVenue!==null){
      if(win.intent!=='shopping'||!shop||sampleAt>=shop.leftWorldMs)continue;
      if(sampleAt<shop.enteredWorldMs){
       // Only original phase-1 outbound shopping already proved at this
       // seal, exactly adjacent to its own measured shop. Hold a bounded
       // candidate for spare budget, never counted as a current model.
       if(prefetchArrival&&phase===1&&!stay&&win.direction==='outbound'&&
          win.startWorldMs<=seal.h.target&&seal.h.target<win.endWorldMs&&
          win.endWorldMs===shop.enteredWorldMs&&shop.enteredWorldMs-seal.h.target<=C.liveLagMs){
        pendingArrivals.push({o,place,ordinal,win,shop});
        pendingArrivals.sort((a,b)=>a.shop.enteredWorldMs-b.shop.enteredWorldMs||a.ordinal-b.ordinal);
        if(pendingArrivals.length>C.plans)pendingArrivals.pop();
       }
       continue;
      }
     }else if(sampleAt<win.startWorldMs||sampleAt>=win.endWorldMs){
      if(prefetchReturn&&returnFromShop&&sampleAt<win.startWorldMs&&
         win.startWorldMs-seal.h.target<=C.liveLagMs){
       // Exact same sealed phase-10 shopping identity only; no inferred
       // future activity. Keep a tiny bounded list of already-inspected
       // candidates, in deterministic earliest-departure order.
       pendingReturns.push({o,place,ordinal,win,shop,returnFromShop});
       pendingReturns.sort((a,b)=>a.win.startWorldMs-b.win.startWorldMs||a.ordinal-b.ordinal);
       if(pendingReturns.length>C.plans)pendingReturns.pop();
      }
      continue;
     }
     windowMatches++;
     // The original phase descriptor does not identify an exact workplace.
     // Until a distinct model workplace/place owner joins it, do not paint a
     // worker en route to a guessed business. Other intents have verified
     // real compatible public venue endpoints, never actual visits.
     if(win.intent==='work'){workOmitted++;continue}
     const route=verifiedRoute(o,place,ordinal,win,stay,sampleAt);
     if(!route)continue;
     const {r,segments}=route;
     const id='anon-model-'+await sha(enc.encode(P.manifestHash+':'+P.epochId+':'+P.epochAt+':'+ordinal));
     selected.add(ordinal);ordinals.set(id,ordinal);tileN++;tileCounts.set(o,tileN);
     if(stay){
      retailStays.push({source:'anonymous-sealed-retail-stay-v1',modelId:id,city:row.city,district:scope.district,venue:r.destinationVenue,
       epochId:scope.epochId,epochAt:scope.epochAt,topologyRevision:scope.topologyRevision,sealSequence:seal.h.sequence,sealAsOfWorldMs:seal.h.target,
       sidewalk:r.pathPoints.at(-2),door:r.pathPoints.at(-1),retailWindow:stay,modelOnly:true,formalPresence:false,formalPurchase:false,confirmedVisit:false});continue;
     }
     plans.push(planDTO(id,o,place,win,shop,returnFromShop,r,segments));
    }
   }
   // Pre-cache one departure only from the exact verified entrance, with
   // all ordinary caps and a real legal door proof. It is not a street
   // actor before startWorldMs, and cannot prolong the original seal.
   for(const {o,place,ordinal,win,shop,returnFromShop} of pendingReturns){
    if(plans.length+retailStays.length>=C.plans||routeAttempts>=C.routeAttempts||Date.now()>=deadline)break;
    if(selected.has(ordinal)||(tileCounts.get(o)??0)>=C.perTile)continue;
    const route=verifiedRoute(o,place,ordinal,win,false,win.startWorldMs);
    if(!route)continue;
    const {r,segments}=route,id='anon-model-'+await sha(enc.encode(P.manifestHash+':'+P.epochId+':'+P.epochAt+':'+ordinal));
    selected.add(ordinal);ordinals.set(id,ordinal);
    plans.push(planDTO(id,o,place,win,shop,returnFromShop,r,segments));break;
   }
   // A floor with no already admitted current candidates never starts
   // an otherwise unnecessary materialization read. For a floor already
   // using the owner identity IN query, append at most one arrival to that
   // same query, after all current models got their chance. No new reads.
   if(plans.length+retailStays.length>0)for(const {o,place,ordinal,win,shop} of pendingArrivals){
    if(plans.length+retailStays.length>=C.plans||routeAttempts>=C.routeAttempts||Date.now()>=deadline)break;
    if(selected.has(ordinal)||(tileCounts.get(o)??0)>=C.perTile)continue;
    const route=verifiedRoute(o,place,ordinal,win,false,shop.enteredWorldMs);
    if(!route)continue;
    const {r,segments}=route,id='anon-model-'+await sha(enc.encode(P.manifestHash+':'+P.epochId+':'+P.epochAt+':'+ordinal));
    selected.add(ordinal);ordinals.set(id,ordinal);
    plans.push(planDTO(id,o,place,win,shop,null,r,segments,true));break;
   }
   if(Date.now()>=deadline)return nope(mode,scope,'projection-deadline');const last=await object(archive,prefix+'seals/national-head.json',16384);
   if(enabled()!==true||!eq(last,seal.h,headFields))return nope(mode,scope,'sealed-model-changed');
   const result={...normal(mode,scope),available:true,reason:plans.length?'verified-model-plans':'no-verified-local-travel-path',sealAsOfWorldMs:seal.h.target,sealSequence:seal.h.sequence,samplingPolicy:geometry.samplingPolicy??'unknown',lagWorldMs:lag,modelPopulation:25000000,districtPopulation:row.population,...(includeRetailWindows===true?{retailStays}:{}),checked,phaseMatches,windowMatches,workOmitted,routeAttempts,lanesRead:usedLanes.size,plans,scope:{epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,worldMs:scope.worldMs,topologyRevision:scope.topologyRevision}};candidateOrdinals.set(result,ordinals);return result;
  }catch{return nope(mode,scope,'sealed-model-projection-unavailable')}
 }});
}

// Server-private exact ordinal recheck. No ordinal or real CID crosses the DTO.
export function readAnonymousStreetOrdinalCandidates(scene,authority){if(authority!==anonymousCurrentStreetAuthority)return null;const x=candidateOrdinals.get(scene);return x?[...x.values()]:scene?.available===false?[]:null}
export function filterMaterializedAnonymousStreet(scene,materialized,authority){if(authority!==anonymousCurrentStreetAuthority||!Array.isArray(materialized)||!materialized.every(x=>N(x,1)))return null;const x=candidateOrdinals.get(scene);if(!x)return scene?.available===false?scene:null;const seen=new Set(materialized);const plans=scene.plans.filter(p=>!seen.has(x.get(p.modelId)));const retailStays=scene.retailStays?.filter(p=>!seen.has(x.get(p.modelId)));return {...scene,plans,...(retailStays?{retailStays}:{}),reason:plans.length?'verified-model-plans':'no-verified-local-travel-path',materializedOmitted:scene.plans.length-plans.length+(scene.retailStays?.length??0)-(retailStays?.length??0)}}

export function inspectAnonymousStreetSamplingOffsets(origin,place,authority){if(authority!==anonymousCurrentStreetAuthority)return null;const r=rangeFor(origin,place);return r?probes(r,place.id+'/'+origin.index+'/'+origin.count+'/'+origin.partition+'/'+origin.slot+'/'+origin.slots):[]}

// Reuse the verified immutable national index, independent of stale travel
// frames. The live caller must prove current database admission separately.
export async function streetRosterOrigin(archive,input,district,epochId,epochAt){
 if(epochId!==P.epochId||epochAt!==P.epochAt)return null;
 const st=state(archive,input),rows=await readStatics(archive,input,st),row=rows.get(district);
 if(!row)return null;
 const places=await readSourcePlaces(input,st,row);
 return {first:row.ordinalFirst,last:row.ordinalLast,places:new Map(places.map(p=>[p.id,p])),range:rangeFor};
}

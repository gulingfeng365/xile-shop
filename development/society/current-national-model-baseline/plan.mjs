// Private owner-side planner only. No API, persistence, scheduling or formal state mutation.
// Inputs must be read by an existing authorized owner, never request-body claims.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const POP=25000000, ADMITTED=600000, STEP=512;
const anchor=h=>[h.epochId,h.epochAt,h.worldVersion,h.processedWorldMs];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function sha(x){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
function verify({districts,projectionDistricts,partitions,expectedPartitionBounds,head,headAfter,scope,source}){
 assert(head&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(head.epochId)&&nat(head.epochAt)&&positive(head.worldVersion)&&nat(head.processedWorldMs)&&head.processedWorldMs>=head.epochAt,'invalid current committed anchor');
 assert(headAfter&&same(anchor(head),anchor(headAfter)),'world anchor moved; retry current owner read');
 assert(scope?.activeTranches===1&&scope.complement===24400000&&scope.total===POP,'missing unique active C38 all-complement scope');
 assert(source&&hash(source.allocationHash)&&hash(source.rangePlanHash)&&hash(source.districtRangesHash)&&hash(source.sourceRoot)&&source.projectionHash==='284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9','missing pinned source proofs');
 assert(Array.isArray(districts)&&districts.length===296,'wrong canonical district count');
 let prev=0;const map=new Map(),cities=new Set();
 for(const d of districts){
  assert(typeof d.district==='string'&&!map.has(d.district)&&nat(d.city)&&d.city<63&&positive(d.population)&&d.ordinalFirst===prev+1&&d.ordinalLast===prev+d.population,'canonical district gap/duplicate/overlap');
  map.set(d.district,d);cities.add(d.city);prev=d.ordinalLast;
 }
 assert(prev===POP&&cities.size===63,'wrong canonical population or city count');
 assert(Array.isArray(projectionDistricts)&&projectionDistricts.length===296,'missing exact C38 projection district scope');
 const projection=new Map();let households=0;
 for(const p of projectionDistricts){const d=map.get(p.district);assert(d&&!projection.has(p.district)&&p.city===d.city&&p.people===d.population&&positive(p.households)&&p.households<=p.people,'C38 projection domain mismatch');projection.set(p.district,p);households+=p.households}
 assert(households===13227834,'C38 household planning conservation');
 assert(Array.isArray(partitions)&&Array.isArray(expectedPartitionBounds)&&partitions.length===1322&&expectedPartitionBounds.length===partitions.length,'missing exact owner partition union');
 const byDistrict=new Map();let selected=0;let last=0;
 for(const [index,r] of partitions.entries()){
  assert(same([r.district,r.firstOrdinal,r.lastOrdinal],expectedPartitionBounds[index]),'owner partition is not exact canonical #968 initialization union');
  const d=map.get(r.district);
  assert(d&&positive(r.firstOrdinal)&&positive(r.lastOrdinal)&&r.firstOrdinal>=d.ordinalFirst&&r.lastOrdinal<=d.ordinalLast&&r.firstOrdinal>last,'owner partition overlap/order/boundary');
  const width=r.lastOrdinal-r.firstOrdinal+1;
  assert(positive(width)&&width<=STEP&&r.selected===width&&nat(r.initialized)&&nat(r.reserved)&&r.initialized+r.reserved===width&&nat(r.adults)&&r.adults<=r.initialized&&(r.blocked===0||r.blocked===1||typeof r.blocked==='boolean'),'invalid partition controls');
  selected+=width;last=r.lastOrdinal;
  if(!byDistrict.has(r.district))byDistrict.set(r.district,[]);
  byDistrict.get(r.district).push(r);
 }
 assert(selected===ADMITTED,'owner snapshot is not the complete 600k initialized-range control');
 return {byDistrict,projection};
}
function* planDistrict(d,rows){
 let next=d.ordinalFirst;
 function* gap(end){while(next<=end){const last=Math.min(end,next+STEP-1);yield [next,last,'model-only',0,0,false];next=last+1}}
 for(const x of rows){
  yield*gap(x.firstOrdinal-1);
  // Exact existing owner partition; do not split the owner proof. Reservation stays excluded.
  yield [x.firstOrdinal,x.lastOrdinal,x.blocked?'unresolved':'initialized-candidate',x.initialized,x.reserved,!!x.blocked];
  next=x.lastOrdinal+1;
 }
 yield*gap(d.ordinalLast);
}
// Returns only compact internal checksums and aggregates, never CID or per-person data.
// The scope/input proof must be independently re-read at activation. This function cannot approve it.
export async function buildNationalBaseline(input,{consumeDistrict}={}){
 const {byDistrict,projection}=verify(input), totals={population:0,modelOnly:0,initialized:0,initializedCandidate:0,unresolvedInitialized:0,reserved:0,partitions:0,ownerPartitions:0,unresolvedPartitions:0};
 const descriptors=[];
 for(const d of input.districts){
  const rows=[];let previous=d.ordinalFirst-1;
  for(const range of planDistrict(d,byDistrict.get(d.district)||[])){
   const [a,b,k,i,r]=range,n=b-a+1;
   assert(a===previous+1&&b<=d.ordinalLast&&positive(n)&&n<=STEP,'planner range conservation');
   previous=b;totals.population+=n;totals.partitions++;
   if(k==='model-only')totals.modelOnly+=n;
   else {totals.ownerPartitions++;totals.initialized+=i;totals.reserved+=r;
    if(k==='unresolved'){totals.unresolvedInitialized+=i;totals.unresolvedPartitions++}
    else totals.initializedCandidate+=i;
   }
   rows.push(range);
  }
  assert(previous===d.ordinalLast,'planner district gap');
  const digest=await sha(rows);
  descriptors.push([d.district,d.population,projection.get(d.district).households,rows.length,digest]);
  // Optional private callback: a consumer may stream the current district to a protected planner.
  // Do not log, publish, or expose these ordinal ranges to clients.
  if(consumeDistrict)await consumeDistrict(Object.freeze({district:d.district,ranges:rows.map(Object.freeze),digest}));
 }
 assert(totals.population===POP&&totals.modelOnly+totals.initialized+totals.reserved===POP&&totals.initializedCandidate+totals.unresolvedInitialized===totals.initialized,'national totals inconsistent');
 const manifest={kind:'national-current-model-baseline-plan-v1',anchor:anchor(input.head),elapsedGameMs:input.head.processedWorldMs-input.head.epochAt,modelHouseholdCount:13227834,scope:{activeTranches:input.scope.activeTranches,complement:input.scope.complement,total:input.scope.total},source:Object.fromEntries(['allocationHash','rangePlanHash','districtRangesHash','sourceRoot','projectionHash'].map(k=>[k,input.source[k]])),districts:descriptors,totals,activationReady:false,formalWrites:0,formalResidentCount:null,activePersonCount:null,employmentCount:null,assetCount:null,streetVisibleCount:null};
 return Object.freeze({...manifest,manifestHash:await sha(manifest)});
}

import test from 'node:test';import assert from 'node:assert/strict';
import {choiceRegionalAuthority as A,createRegionalChoiceReader,originalRegionalScope} from './xl-choice-01-regional.mjs';
const a='YD-XL-XLC-YX',b='YD-XL-XLC-SQ',c='YD-XL-XLC-NW',selection={kind:'districts',ids:[a,b,c]},ctx={epochId:'fixture',worldVersion:1,worldMs:100,actorScope:'isolated-role'};
const scope=(regionId,extra={})=>({...ctx,regionId,...extra});
const option=(regionId,id,price,metres,extra={})=>({id,version:'r1',source:'original-adapter-isolated-contract',label:id,scope:scope(regionId),updatedAt:90,expiresAt:120,availability:'available',metrics:{totalCost:price,metres},...extra});
function fixture({maxCandidates=4096,concurrency=2}={}){
 let actor={...ctx},denied=new Set(),versions=new Map(),incomplete=new Set(),unknown=new Set(),expired=new Set(),calls={pins:0,snapshots:0,current:0,active:0,peak:0},clock=0;
 const rows=regionId=>regionId===a?[option(a,'same-door',20,5),option(a,'another-door',25,40)]:regionId===b?[option(b,'same-door',9,100),option(b,'second-door',15,15)]:[option(c,'c-door',30,30)];
 const d=createRegionalChoiceReader({concurrency,maxCandidates,ttlMs:10000,now:()=>clock,readActorContext:async()=>({authorized:true,context:actor}),
 readRegionAuthority:async({regionId})=>{calls.pins++;return denied.has(regionId)?{authorized:false}:{authorized:true,scope:scope(regionId),version:versions.get(regionId)??'s1'}},
 readRegionSnapshot:async({scope,query})=>{calls.snapshots++;calls.active++;calls.peak=Math.max(calls.peak,calls.active);await new Promise(r=>setTimeout(r,1));calls.active--;const options=rows(scope.regionId);if(unknown.has(scope.regionId))options.push(option(scope.regionId,'uncertain',1,null,{availability:'unknown'}));if(expired.has(scope.regionId))options.push(option(scope.regionId,'expired',50,1,{expiresAt:100}));
 return {authorized:true,scope,query,version:versions.get(scope.regionId)??'s1',complete:!incomplete.has(scope.regionId),options}},
 readRegionCurrentOption:async({scope,id})=>{calls.current++;return {authorized:true,option:rows(scope.regionId).find(x=>x.id===id)}}},A);
 return {d,calls,deny:id=>denied.add(id),allow:id=>denied.delete(id),change:id=>versions.set(id,'s2'),incomplete:id=>incomplete.add(id),unknown:id=>unknown.add(id),expired:id=>expired.add(id),changeActor:()=>actor={...actor,actorScope:'other'},advance:()=>clock=10001,search:(extra={})=>d.search({domain:'shopping',query:'meal',selection,...extra},A)};
}
test('original federal/state/city hierarchy expands exact district IDs, nationwide bounded owner authorization not a resident scan',async()=>{
 assert.equal(originalRegionalScope({kind:'federal',id:'YD'},A).regions.length,296);assert.equal(originalRegionalScope({kind:'city',id:'YD-XL-XLC'},A).regions.length,6);
 assert.equal(originalRegionalScope({kind:'state',id:'YD-XL'},A).regions.length>6,true);assert.equal(originalRegionalScope({kind:'districts',ids:[a,a]},A).ok,false);
 const f=fixture({concurrency:8});for(const d of originalRegionalScope({kind:'federal',id:'YD'},A).regions)if(![a,b].includes(d.id))f.deny(d.id);
 const r=await f.search({selection:{kind:'federal',id:'YD'}});assert(r.ok);assert.equal(r.regions,296);assert.equal(r.regionCoverage.filter(x=>x.status==='denied').length,294);assert(r.regionCoverage.filter(x=>x.status==='denied').every(x=>x.reason==='original-owner-denied'));assert.equal(f.calls.snapshots,2);assert(f.calls.peak<=8);assert.equal(r.lowestTotalCost,null);assert.equal(r.knownAvailableSubsetMin,9);
});
test('global weighted and single rank stable with duplicate original ID in separate districts; cached private page rechecks pins only',async()=>{
 const f=fixture(),first=await f.search({limit:2});assert(first.ok&&first.complete);assert.equal(first.lowestTotalCost,9);assert.equal(first.options[0].regionId,b);assert.equal(first.options[0].originalId,'same-door');assert.equal(f.calls.snapshots,3);
 const page2=await f.search({limit:2,cursor:first.nextCursor});assert(page2.ok);assert.equal(f.calls.snapshots,3);assert.equal(new Set([...first.options,...page2.options].map(x=>x.id)).size,4);
 const close=await f.search({sortMetric:'metres',mode:'self'});assert.equal(close.options[0].regionId,a);assert.equal(close.lowestTotalCost,9);
 const v=await f.d.validateOriginalSelection({id:close.options[0].id,version:close.options[0].version},A);assert(v.ok);assert.equal(v.ownerInput.scope.regionId,a);assert.equal(v.ownerInput.id,'same-door');assert.equal(v.authorizesWrite,false);assert.equal(f.calls.current,1);
 f.change(a);assert.equal((await f.d.validateOriginalSelection({id:close.options[0].id,version:'r1'},A)).ok,false);assert.equal(f.calls.current,1);
});
test('denied/incomplete/expired or uncertain district/offer blocks range minimum, displays verified subset, hard lock retains uncertainty',async()=>{
 const f=fixture();f.deny(c);f.unknown(b);const r=await f.search({filters:{metres:20}});assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);assert.equal(r.knownAvailableSubsetMin,15);assert(r.uncertainFilterCount>=1);
 f.allow(c);f.incomplete(a);assert.equal((await f.search()).lowestTotalCost,null);
 const g=fixture();g.expired(c);const e=await g.search();assert.equal(e.lowestTotalCost,null);assert(e.options.some(x=>x.reason==='expired-or-unbounded'));
});
test('revoked authorization or changed role on page and selection refuses old candidate data; no private rescan',async()=>{
 const f=fixture(),r=await f.search({limit:1});f.deny(b);const p=await f.search({limit:1,cursor:r.nextCursor});assert.equal(p.code,'regional-cursor-stale');assert.deepEqual(p.options,[]);assert.equal(f.calls.snapshots,3);
 const again=await f.search({limit:1});assert.equal(again.lowestTotalCost,null);f.changeActor();assert.equal((await f.search({limit:1,cursor:again.nextCursor})).code,'regional-cursor-stale');assert.equal((await f.d.validateOriginalSelection({id:again.options[0].id,version:'r1'},A)).ok,false);
});
test('candidate cap stops further regional snapshot reads, deterministic subset/explicit no minimum; TTL and scope/strategy cursor invalidation',async()=>{
 const f=fixture({maxCandidates:2,concurrency:1}),r=await f.search({limit:1});assert.equal(r.searchLimited,true);assert.equal(r.lowestTotalCost,null);assert.equal(f.calls.snapshots,2);assert.equal(r.regionCoverage.filter(x=>x.status==='unread-budget'&&x.reason==='candidate-budget-not-read').length,1);assert.equal(r.regionCoverage.filter(x=>x.status==='truncated'&&x.reason==='candidate-budget-truncated').length,1);
 const p=await f.search({cursor:r.nextCursor,limit:1,sortMetric:'metres'});assert.equal(p.code,'regional-cursor-stale');
 const g=fixture(),q=await g.search({limit:1});g.advance();assert.equal((await g.search({cursor:q.nextCursor,limit:1})).code,'regional-cursor-stale');
});
test('cancelled old regional search cannot clear newer session; raw original scope private fields stripped',async()=>{
 let release,started;const waiting=new Promise(r=>release=r),ready=new Promise(r=>started=r);let old=true;
 const d=createRegionalChoiceReader({readActorContext:async()=>({authorized:true,context:{...ctx,secret:'private-context'}}),
 readRegionAuthority:async({regionId})=>({authorized:true,scope:{...scope(regionId),secret:'private-scope'},version:'s1'}),
 readRegionSnapshot:async({scope,query})=>{if(old){old=false;started();await waiting}return {authorized:true,scope,query,version:'s1',complete:true,options:[option(scope.regionId,'same',5,1)]}},
 readRegionCurrentOption:async()=>null},A);
 const signal=new AbortController(),first=d.search({domain:'shopping',query:'old',selection:{kind:'districts',ids:[a,b]},signal:signal.signal},A);await ready;signal.abort();
 const fresh=await d.search({domain:'shopping',query:'new',selection:{kind:'districts',ids:[a,b]},limit:1},A);assert(fresh.ok);assert(!JSON.stringify(fresh).includes('private-'));
 release();assert.equal((await first).ok,false);
 const next=await d.search({domain:'shopping',query:'new',selection:{kind:'districts',ids:[a,b]},limit:1,cursor:fresh.nextCursor},A);assert(next.ok);
});
test('regional current-route evidence filter with no route owner reports zero verified route, not empty region or global cheapest',async()=>{
 const f=fixture(),r=await f.search({routeFilter:'current-verified'});assert(r.ok);assert.equal(r.regions,3);assert.equal(r.matched,0);assert.equal(r.noCurrentRoute,true);assert.equal(r.lowestTotalCost,null);assert.equal(r.complete,false);assert.equal(r.routeCoverage.missing,5);
 const any=await f.search({limit:1});assert(any.nextCursor);assert.equal((await f.search({routeFilter:'static-only',limit:1,cursor:any.nextCursor})).code,'regional-cursor-stale');
});

test('regional job highest quote symmetric with minimum: full pages, incomplete scope and unresolved higher hard-filter candidate',async()=>{
 let unavailable=false,unknown=false;
 const d=createRegionalChoiceReader({readActorContext:async()=>({authorized:true,context:ctx}),
  readRegionAuthority:async({regionId})=>unavailable&&regionId===b?{authorized:false}:{authorized:true,scope:scope(regionId),version:'job-r1'},
  readRegionSnapshot:async({scope:s,query})=>({authorized:true,scope:s,query,version:'job-r1',complete:true,options:[option(s.regionId,'job',null,null,{metrics:{wage:s.regionId===a?14:16,commuteMetres:s.regionId===b&&unknown?null:2}})]}),
  readRegionCurrentOption:async()=>null},A);
 const q={domain:'jobs',query:'job',selection:{kind:'districts',ids:[a,b]},limit:1};
 const first=await d.search(q,A);assert.equal(first.highestWage,16);assert.equal(first.knownAvailableSubsetMaxWage,16);const next=await d.search({...q,cursor:first.nextCursor},A);assert.equal(next.highestWage,16);
 unknown=true;const hard=await d.search({...q,filters:{commuteMetres:5}},A);assert.equal(hard.highestWage,null);assert.equal(hard.knownAvailableSubsetMaxWage,14);
 unavailable=true;const partial=await d.search(q,A);assert.equal(partial.complete,false);assert.equal(partial.highestWage,null);assert.equal(partial.knownAvailableSubsetMaxWage,14);
});

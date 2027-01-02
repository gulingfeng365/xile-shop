import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {choiceDirectoryAuthority as A,originalRegionChildren,createChoicePublicDirectory,bindPrivateChoiceSource} from './xl-choice-01-public-directory.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const districts=territories.filter(t=>t.tier==='district'),r0=districts[0].id,r1=districts[1].id;
const pin0={world:'YD',revision:'original-fixture',manifestDigest:hash('manifest'),registryDigest:hash('registry')};
const record=(id,n=0)=>({id,kind:'building',status:'source-record',recordDigest:hash([id,n]),privateBudget:999,owner:'secret',name:'not-public'});
// Synthetic owner paging contract, actual region IDs only; actual A registry
// directory runs separately in the opt-in integration.
function fakeRegistry({revision=0,changed=false,badPage=false,delay=null}={}){
 const pin={...pin0,revision:'fixture-'+revision,registryDigest:hash(['registry',revision])};
 const rows=new Map(districts.map(d=>[d.id,[{id:d.id,kind:'admin-district',status:'source-record',recordDigest:hash(d.id)},...Array.from({length:d.id===r0?450:2},(_,i)=>record(d.id+'-fixture-'+i,changed&&d.id===r0&&i===0?1:0))]]));
 const districtDigest=id=>hash(rows.get(id));
 return {pin:()=>pin,readDistrictPin:q=>({districtId:q.districtId,registryDigest:pin.registryDigest,districtDigest:districtDigest(q.districtId),recordCount:rows.get(q.districtId).length,activationEligible:false}),
  readDistrict:async q=>{if(delay)await delay();const all=rows.get(q.districtId);return {scope:'candidate-public-source-only',districtId:q.districtId,registryDigest:pin.registryDigest,districtDigest:districtDigest(q.districtId),total:all.length,offset:q.offset,limit:q.limit,activationEligible:false,records:all.slice(q.offset,q.offset+q.limit),nextOffset:badPage?null:q.offset+q.limit<all.length?q.offset+q.limit:null}}};
}
test('real original geography hierarchy 12/63/296 with no business offers, malformed source unknown',async()=>{
 const states=originalRegionChildren('YD',A).rows;assert.equal(states.length,12);const cities=states.flatMap(s=>originalRegionChildren(s.id,A).rows);assert.equal(cities.length,63);
 const ds=cities.flatMap(c=>originalRegionChildren(c.id,A).rows);assert.equal(ds.length,296);assert.equal(new Set(ds.map(x=>x.id)).size,296);
 assert.equal(originalRegionChildren('YD',Symbol()).ok,false);
 const noOwner=createChoicePublicDirectory({getRegistry:()=>null},A);assert.equal((await noOwner.readPublicDistrict({regionId:r0},A)).ok,false);
 const d=createChoicePublicDirectory({getRegistry:()=>fakeRegistry({badPage:true})},A);assert.equal((await d.readPublicDistrict({regionId:r0},A)).code,'catalogue-truncated-or-unverified');
});
test('all public pages, private fields excluded, scoped semantic cache invalidation only changed district',async()=>{
 let registry=fakeRegistry(),d=createChoicePublicDirectory({getRegistry:()=>registry},A);
 const first=await d.readPublicDistrict({regionId:r0,limit:100},A);assert(first.ok);assert.equal(first.matched,451);assert.equal(first.rows.length,100);
 let next=first.nextCursor,seen=new Set(first.rows.map(x=>x.id));
 while(next){const page=await d.readPublicDistrict({regionId:r0,limit:100,cursor:next},A);for(const row of page.rows)seen.add(row.id);next=page.nextCursor}
 assert.equal(seen.size,451);assert.equal(d.stats(A).registryPageReads,3);assert.equal(first.lowestTotalCost,null);assert.equal(first.formalCompleteness,false);assert(!JSON.stringify(first).includes('secret'));assert(!JSON.stringify(first).includes('privateBudget'));
 const other=await d.readPublicDistrict({regionId:r1},A);registry=fakeRegistry({revision:1,changed:true});
 assert((await d.readPublicDistrict({regionId:r1},A)).ok);assert.equal(d.stats(A).registryPageReads,4);
 assert.equal((await d.readPublicDistrict({regionId:r0,cursor:first.nextCursor},A)).code,'directory-cursor-stale');assert.equal(d.stats(A).invalidations,1);assert.equal(d.stats(A).registryPageReads,7);
 assert.equal(other.districtDigest,(await d.readPublicDistrict({regionId:r1},A)).districtDigest);
});
test('shared in-flight catalogue, cancelled reader ignores late result, concurrent revision rejects stale',async()=>{
 let release,started=0;const gate=new Promise(r=>release=r);
 let registry=fakeRegistry({delay:async()=>{started++;await gate}}),d=createChoicePublicDirectory({getRegistry:()=>registry},A);
 const stop=new AbortController(),a=d.readPublicReferences({regionId:r0,signal:stop.signal},A),b=d.readPublicReferences({regionId:r0},A);
 while(!started)await new Promise(r=>setTimeout(r,0));stop.abort();release();assert.equal((await a).code,'query-cancelled');assert((await b).ok);assert.equal(d.stats(A).loads,1);assert.equal(d.stats(A).coalesced,1);
 let begin,open;const wait=new Promise(r=>open=r),pending=fakeRegistry({revision:1,changed:true,delay:async()=>{begin=true;await wait}});
 registry=pending;const old=d.readPublicReferences({regionId:r0},A);while(!begin)await new Promise(r=>setTimeout(r,0));registry=fakeRegistry({revision:2,changed:true});open();assert.equal((await old).code,'catalogue-revision-changed');
});
test('per-actor private original reads never shared, truncated source never asserts lowest, cancellation before owner',async()=>{
 const d=createChoicePublicDirectory({getRegistry:()=>fakeRegistry()},A);let n=0,details=0;
 const scope=actorScope=>({epochId:'fixture',worldVersion:1,worldMs:100,regionId:r0,actorScope});
 const deps=bindPrivateChoiceSource({directory:d,readPrivateSnapshot:async({domain,scope,query,publicDirectory})=>{
  n++;const l=scope.actorScope==='actor-A'?9:18;return {authorized:true,scope,query,version:'fixture-1',complete:true,businessScopeComplete:scope.actorScope==='actor-A',catalogueDigest:publicDirectory.districtDigest,
   options:[{id:'private-option-'+scope.actorScope,version:'1',label:'isolated original candidate',source:'synthetic-owner',scope,availability:'available',updatedAt:100,expiresAt:120,metrics:{totalCost:l}}]};
 },readPrivateCurrentOption:async()=>{details++;return null}},A),reader=createChoiceReader(deps,C);
 const [a,b]=await Promise.all([reader.search({domain:'shopping',scope:scope('actor-A'),query:'same'},C),reader.search({domain:'shopping',scope:scope('actor-B'),query:'same'},C)]);
 assert.equal(n,2);assert.equal(a.lowestTotalCost,9);assert.equal(b.lowestTotalCost,null);assert.equal(b.options[0].metrics.totalCost,18);assert.equal(d.stats(A).registryPageReads,3);
 await reader.getOptionDetails({domain:'shopping',scope:scope('actor-B'),query:'same',id:'private-option-actor-A'},C);assert.equal(details,1);
 const ctl=new AbortController();ctl.abort();assert.equal((await reader.search({domain:'shopping',scope:scope('actor-A'),query:'same',signal:ctl.signal},C)).code,'query-cancelled');assert.equal(n,2);
});

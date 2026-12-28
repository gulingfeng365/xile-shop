import test from 'node:test';
import assert from 'node:assert/strict';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {readMealChoice,readJobChoice} from './xl-choice-01-adapters.mjs';
import {address} from '../../site/city2d-jobs.js';
const scope={epochId:'test-epoch',worldVersion:10,worldMs:100,regionId:'district-fixture'};
const option=(id,metrics,extra={})=>({id,version:'r1',source:'test-owner',label:id,availability:'available',scope,updatedAt:90,expiresAt:120,metrics,...extra});
let options, complete, version;
const reader=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,options,complete,version}),readCurrentOption:async({id})=>({authorized:true,option:options.find(o=>o.id===id)})},choiceReadAuthority);
const search=(extra={})=>reader.search({domain:'shopping',scope,query:'meal',...extra},choiceReadAuthority);
test('complete scoped minimum across pages, independent self-choice and stale cursor',async()=>{
 options=[option('a',{totalCost:20,metres:100}),option('z',{totalCost:9,metres:500}),option('b',{totalCost:15,metres:60})];complete=true;version='v1';
 const a=await search({limit:1});assert.equal(a.lowestTotalCost,9);assert.equal(a.options[0].id,'z');
 assert.equal((await search({cursor:a.nextCursor,limit:1})).options[0].id,'b');
 assert.equal((await search({mode:'self'})).options[0].id,'a');
 const ranking=await search({preferences:{metres:1}});assert.equal(ranking.options[0].id,'b');
 version='v2';assert.equal((await search({cursor:a.nextCursor,limit:1})).code,'cursor-stale');
 complete=false;assert.equal((await search()).lowestTotalCost,null);
});
test('unknown, expiry, hard limits, wrong scope and private data never masquerade',async()=>{
 options=[option('a',{totalCost:20,metres:100},{secret:'other actor'}),option('b',{totalCost:1},{expiresAt:100}),option('c',{totalCost:3},{availability:'unknown'})];complete=true;
 const a=await search();assert.equal(a.lowestTotalCost,null);assert.equal(a.options[0].id,'a');assert.equal(a.options[1].availability,'unknown');assert(!JSON.stringify(a).includes('other actor'));
 assert.equal((await search({filters:{metres:150}})).matched,1);
 assert.equal((await reader.search({domain:'shopping',scope,query:'meal'})).code,'invalid-scope');
 options.push(option('d',{totalCost:1},{scope:{...scope,regionId:'other'}}));assert.equal((await search()).code,'malformed-or-duplicate-option');
});
test('selected version is re-read and never authorizes confirmation',async()=>{
 options=[option('a',{totalCost:20})];
 const q={domain:'shopping',scope,id:'a',query:'meal',version:'r1'};
 const a=await reader.validateSelection(q,choiceReadAuthority);assert.equal(a.ok,true);assert.equal(a.authorizesWrite,false);assert.equal(a.requiresOriginalOwnerConfirmation,true);
 options[0].version='r2';assert.equal((await reader.validateSelection(q,choiceReadAuthority)).code,'selection-changed');
});
test('actual canonical meal door adapter, synthetic firm, route and quote; tour/closed/other sku denied',()=>{
 const doorId=address(0,6).id,lot={plotId:doorId,city:0,use:'retail',sector:6,name:'fixture'};
 const firms=[];firms[6]={city:0,sector:6,open:true,price:18,stock:3};
 const route={reachable:true,originId:doorId,doorId,worldVersion:10,metres:0,arrivalMs:100};
 const q={scope,city:0,originId:doorId,doorId,lot,firms,kind:'firm',route,hours:null,version:'r1',expiresAt:120,budget:50,sku:'city-commodity:6'};
 const r=readMealChoice(q);assert.equal(r.availability,'available');assert.equal(r.metrics.totalCost,18);
 assert.equal(readMealChoice({...q,lot:{...lot,site:true}}),null);
 assert.equal(readMealChoice({...q,sku:'enterprise-food:1'}),null);
 assert.equal(readMealChoice({...q,route:{...route,metres:10,arrivalMs:110}}).availability,'unknown');
 firms[6].stock=0;assert.equal(readMealChoice(q).availability,'unavailable');
 firms[6].open=false;assert.equal(readMealChoice(q),null);
});
test('job hiring flag/wage does not become a verified vacancy',()=>{
 const v={ok:true,scope:'formal-game-job-opportunity-v1',worldVersion:10,writes:0,authorizesEmployment:false,firmKey:'2',roleIndex:1,roleTitle:'role',advertisedRecruitment:true,postedGeneratedShiftVerified:true,wageQuote:50,budgetCanCoverQuote:true};
 const q={scope,view:v,version:'r1',expiresAt:120};
 assert.equal(readJobChoice(q).availability,'unknown');assert.equal(readJobChoice({...q,view:{...v,existingHumanRoleOccupied:true}}).availability,'unavailable');
 assert.equal(readJobChoice({...q,view:{...v,worldVersion:9}}),null);
});
import {readPublicRentalChoice,readLastMileChoice} from './xl-choice-01-adapters.mjs';
test('public legal listing stays unknown without a formal writer and applicant permission',()=>{
 const o={authorityVerified:true,epochId:scope.epochId,worldVersion:10,district:scope.regionId,kind:'public-authorized-lease',
 authorizesWrite:false,offerId:'offer1',homeId:'h1',currentVerifiedGeometry:true,legalLayoutVerified:true,quote:{currency:'联邦币',priceVerified:true,offerId:'offer1',homeId:'h1',amount:30,periodShifts:44},consent:{offerOpen:true,allowLease:true},rights:{noCompetingClaim:true}};
 const listing={status:'read-only-offers',writes:0,authorizesLease:false,notReservations:true,offers:[o]};
 const q={scope,listing,periodShifts:44,version:'r1',expiresAt:120};
 assert.equal(readPublicRentalChoice(q)[0].availability,'unknown');
 assert.equal(readPublicRentalChoice({...q,applicantReview:{status:'public-rental-owner-review-only',payload:{offerId:'offer1'}}})[0].reason,'review-only-writer-not-connected');
 assert.equal(readPublicRentalChoice({...q,periodShifts:22}).length,0);o.rights.noCompetingClaim=false;assert.equal(readPublicRentalChoice(q).length,0);
});
test('original last mile geometry projection cannot establish dynamic travel or disclose actor',()=>{
 const s={scope:'isolated-occupation-approach-v1',epochId:scope.epochId,worldVersion:10,worldMs:100,journeyId:'j1',pts:[[0,0],[24,0],[24,48]],len:[0,24,72],cid:'private'};
 const q={scope,plan:{ok:true,state:s},version:'r1',expiresAt:120};
 const r=readLastMileChoice(q);assert.equal(r.metrics.walkingMetres,3);assert.equal(r.availability,'unknown');assert(!JSON.stringify(r).includes('private'));
 s.len[2]=0;assert.equal(readLastMileChoice(q),null);
});
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {planLastMile} from '../society/world63-occupation-commute.mjs';
test('all 63 city existing workplace door last-mile owner: route adapters never claim formal arrival',()=>{
 const map=expand(region(simulate(0)),0,()=>{});let mapped=0,nonzero=0;
 for(let city=0;city<63;city++){
  const sector=4,a=address(city,sector),tile=map.at(a.i*width,originY(a.j)),door=tile.stops[a.id].slice(0,2),id='fixture-'+city;
  const start=[[0,36],[-36,0],[36,0],[0,-36],[-30,30],[30,30],[-16,0],[0,16]].map(([dx,dy])=>[door[0]+dx,door[1]+dy]).find(p=>!blocker('street',...p,map,true)&&pedestrianRoadPlace(map.at(...p),...p)!=='road')??door;
  const member={ok:true,epochId:'isolated-epoch',worldVersion:7,sampleWorldMs:3600000,sceneRevision:3,assignmentRevision:2,employerRevision:11,shiftStart:3000000,roleKey:'base:0',id,cid:'private-fixture-'+city,generation:1,city,room:'street',x:start[0],y:start[1],employerId:'firm:'+city+':'+sector,intent:'work',state:'away'};
  const source={source:'authoritative-scene',epochId:member.epochId,worldVersion:7,id,cid:member.cid,generation:1,city,room:'street',position:start,sampleWorldMs:3600000,motionMs:10000,sceneRevision:3};
  const station={employerId:member.employerId,city,sector,plotId:a.id,floor:1,assignmentRevision:2};
  const plan=planLastMile(map,{member,station,source,worldMs:3600000,worldVersion:7,assignmentRevision:2,journeyId:'fixture-trip-'+city});
  if(!plan.ok)continue;
  const r=readLastMileChoice({scope:{epochId:member.epochId,worldVersion:7,worldMs:3600000,regionId:a.id},plan,version:'r1',expiresAt:3601000});
  assert.ok(r);assert.equal(r.availability,'unknown');assert.equal(r.metrics.durationMs,undefined);assert(!JSON.stringify(r).includes(member.cid));mapped++;if(r.metrics.walkingMetres>0)nonzero++;
 }
 console.log({mapped,nonzero,attempted:63});assert.equal(mapped,63);assert.equal(nonzero,63);
});
test('unknown hard filter candidate with potentially cheaper cost blocks minimum; known exclusion does not',async()=>{
 complete=true;options=[option('a',{totalCost:20,metres:100.25}),option('b',{totalCost:1,metres:null}),option('c',{totalCost:2,metres:150.125})];
 const q={filters:{metres:150}};
 const a=await search(q);assert.equal(a.matched,1);assert.equal(a.uncertainFilterCount,1);assert.equal(a.lowestTotalCost,null);
 options[1].metrics.totalCost=30;assert.equal((await search(q)).lowestTotalCost,20);
 const b=await search({filters:{metres:100.24}});assert.equal(b.matched,0);assert.equal(b.lowestTotalCost,null);
});
test('motion-clock expiry is not world-time converted and scope proof includes exact role/frame',async()=>{
 const a={...scope,motionMs:25,clockRevision:2,actorScope:'opaque-role-a'},b={...a,motionMs:30};
 const reader=createChoiceReader({readSnapshot:async({scope,query})=>({authorized:true,scope,query,complete:true,version:'v1',options:[option('ticket',{totalCost:3},{scope,expiresAt:null,expiresMotionMs:30})]}),readCurrentOption:async()=>({authorized:true,option:option('ticket',{totalCost:3},{scope:a,expiresAt:null,expiresMotionMs:30})})},choiceReadAuthority);
 const q={domain:'transport',query:'leg',scope:a};const fresh=await reader.search(q,choiceReadAuthority);assert.equal(fresh.options[0].availability,'available');assert.equal(fresh.options[0].expiresAt,null);assert.equal(fresh.options[0].expiresMotionMs,30);
 const old=await reader.search({...q,scope:b},choiceReadAuthority);assert.equal(old.options[0].availability,'unknown');assert.equal(old.lowestTotalCost,null);
 assert.equal((await reader.validateSelection({...q,scope:{...a,actorScope:'other'},id:'ticket',version:'r1'},choiceReadAuthority)).code,'selection-unverified');
});
test('single raw metric and weighted priorities distinguish hard conditions, unknown fees, stable ties and cursor strategy',async()=>{
 options=[option('b',{totalCost:12,metres:30,deliveryFee:2}),option('a',{totalCost:12,metres:30,deliveryFee:2}),option('c',{totalCost:8,metres:200,deliveryFee:5}),
  option('d',{totalCost:4,metres:null,deliveryFee:null},{availability:'unknown'}),option('e',{totalCost:9,metres:1,deliveryFee:null},{availability:'unknown'})];complete=true;version='sort-1';
 const single=await search({mode:'self',sortMetric:'metres',limit:1});assert.equal(single.options[0].id,'a');assert.equal(single.sort.direction,'min');assert.equal(single.lowestTotalCost,null);
 assert.equal((await search({mode:'self',sortMetric:'metres',limit:1,cursor:single.nextCursor})).options[0].id,'b');
 assert.equal((await search({mode:'self',sortMetric:'totalCost',limit:1,cursor:single.nextCursor})).code,'cursor-stale');
 const byCost=await search({preferences:{totalCost:100,metres:0}});assert.equal(byCost.options[0].id,'c');
 const byDistance=await search({preferences:{totalCost:0,metres:100}});assert.equal(byDistance.options[0].id,'a');
 const locked=await search({preferences:{totalCost:100,metres:0},filters:{metres:40,deliveryFee:2}});assert.deepEqual(locked.options.map(x=>x.id),['a','b']);assert.equal(locked.lowestTotalCost,null);assert(locked.uncertainFilterCount>=2);
 assert.equal((await search({sortMetric:'wage'})).code,'invalid-sort-metric');complete=false;
 assert.equal((await search({mode:'self',sortMetric:'metres'})).lowestTotalCost,null);
});
test('tagged physical basket cannot claim available headline minimum with missing or inconsistent fulfillment costs',async()=>{
 const line={sku:'food',specificationId:'pack',name:'food',specificationLabel:'pack',quantity:1,unitPrice:3,availableStock:1};
 options=[option('known',{goodsSubtotal:12,totalCost:12,deliveryFee:0,taxCost:0,mandatoryFees:0},{fulfillment:'pickup',orderLines:[{...line,unitPrice:12}]}),
  option('bad',{goodsSubtotal:3,totalCost:3,deliveryFee:null,taxCost:0,mandatoryFees:0},{fulfillment:'delivery',orderLines:[line]})];
 complete=true;version='bad-fee';const r=await search({sortMetric:'totalCost'});assert.equal(r.options[0].id,'known');assert.equal(r.options[1].availability,'unknown');assert.equal(r.lowestTotalCost,null);
 options[1].metrics.deliveryFee=2;version='bad-sum';assert.equal((await search()).options[1].availability,'unknown');
 options[1].metrics.totalCost=5;version='valid-sum';assert.equal((await search()).lowestTotalCost,5);
});
test('route evidence filter separates current, static and missing, no usable current path remains explicit and global price unknown',async()=>{
 options=[option('local-static',{totalCost:8,staticRouteMetres:25,metres:null},{routeStatus:'static-only',availability:'unknown'}),
  option('cross-unknown',{totalCost:2,staticRouteMetres:null,metres:null},{routeStatus:'unverified',availability:'unknown'}),
  option('no-fields',{totalCost:4},{availability:'available'})];complete=true;version='route-filter';
 const cur=await search({routeFilter:'current-verified'});assert(cur.ok);assert.equal(cur.matched,0);assert.equal(cur.noCurrentRoute,true);assert.equal(cur.lowestTotalCost,null);assert.deepEqual(cur.routeCoverage,{currentVerified:0,staticOnly:1,stationAccessOnly:0,unverified:1,missing:1,notApplicable:0});
 const staticView=await search({routeFilter:'static-only',sortMetric:'staticRouteMetres'});assert.equal(staticView.matched,1);assert.equal(staticView.options[0].id,'local-static');assert.equal(staticView.lowestTotalCost,null);
 const unknownView=await search({routeFilter:'unverified'});assert.equal(unknownView.matched,2);assert.equal(unknownView.lowestTotalCost,null);
 options.push(option('current',{totalCost:12,staticRouteMetres:50,metres:50},{routeStatus:'current-verified'}));version='route-current';
 const next=await search({routeFilter:'current-verified'});assert.equal(next.matched,1);assert.equal(next.noCurrentRoute,false);assert.equal(next.lowestTotalCost,null);
 const first=await search({routeFilter:'static-evidence',limit:1});assert(first.nextCursor);assert.equal((await search({routeFilter:'any',limit:1,cursor:first.nextCursor})).code,'cursor-stale');
 assert.equal((await search({routeFilter:'guessed-route'})).code,'invalid-route-filter');
});
test('virtual/delivery fulfilment distinct from unverified pedestrian route, cannot poison current pickup scope or appear route eligible',async()=>{
 const line={sku:'food',specificationId:'pack',name:'food',specificationLabel:'pack',quantity:1,unitPrice:2,availableStock:null};
 options=[option('virtual',{goodsSubtotal:2,totalCost:2,deliveryFee:null,taxCost:0,mandatoryFees:0},{fulfillment:'virtual-inventory',orderLines:[line]}),option('walk',{totalCost:9,metres:5},{routeStatus:'current-verified'})];complete=true;version='route-applicability';
 const r=await search({routeFilter:'current-verified'});assert.equal(r.matched,1);assert.equal(r.options[0].id,'walk');assert.equal(r.lowestTotalCost,9);assert.equal(r.routeCoverage.notApplicable,1);
 assert.equal((await search({routeFilter:'unverified'})).matched,0);
 assert.equal((await search()).lowestTotalCost,2);
});

test('R857 displayed calendar anchors 1999/2009 do not expire or revive elapsed and motion scoped offers',async()=>{
 const {admittedWorldClock}=await import('../society/world-clock-contract.mjs');
 const month=31*24*60*60*1000,base={epochId:'isolated-calendar',worldVersion:1,regionId:'fixture-region',actorScope:'fixture-role'};
 const clock=(year,elapsed,motion,day)=>admittedWorldClock({protocol:'world63-dual-phase-v1',worldMs:elapsed,motionMs:motion,revision:1,paused:false,rate:50,calendar:{revision:'display-'+year,localIso:year+'-'+day+'T00:00:00.000+08:00',displayInstantMs:Date.parse(year+'-'+day+'T00:00:00.000+08:00')}},{dual:true});
 const mkScope=c=>({...base,worldMs:c.worldMs,motionMs:c.motionMs,clockRevision:c.revision});
 const owner=(scope,id)=>option(id,{totalCost:5},{scope,updatedAt:0,expiresAt:id==='elapsed'?month:null,...(id==='motion'?{expiresMotionMs:month/50}:{})});
 const choice=createChoiceReader({readSnapshot:async({scope,query})=>({authorized:true,scope,query,complete:true,version:'fixed-owner',options:['elapsed','motion'].map(id=>owner(scope,id))}),readCurrentOption:async({scope,id})=>({authorized:true,option:owner(scope,id)})},choiceReadAuthority);
 const check=async (c,state)=>{
  assert(c.calendar);const scope=mkScope(c),query='fixture',q={scope,domain:'transport',query};
  const r=await choice.search(q,choiceReadAuthority);assert(r.ok);assert(r.options.every(o=>o.availability===state));assert.equal(r.lowestTotalCost,state==='available'?5:null);
  for(const id of ['elapsed','motion']){const v=await choice.validateSelection({...q,id,version:'r1'},choiceReadAuthority);assert.equal(v.ok,state==='available');assert.equal(v.authorizesWrite,false)}
 };
 for(const year of ['1999','2009']){await check(clock(year,month-1,month/50-1,'01-31'),'available');await check(clock(year,month,month/50,'02-01'),'unknown')}
 await check(clock('1999',month,month/50,'01-01'),'unknown'); // display rollback only, elapsed remains expired
});

test('optional independently verified bed capacity preserves legacy housing metric shape and unknown hard scope',async()=>{
 const rows=[option('legacy',{totalCost:10,areaM2:40}),option('small',{totalCost:8,bedCapacity:1}),option('fit',{totalCost:20,bedCapacity:3})];
 const source=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,complete:true,version:'beds',options:rows}),readCurrentOption:async()=>null},choiceReadAuthority),q={domain:'housing',scope,query:'rent'};
 const raw=await source.search(q,choiceReadAuthority);assert.equal(Object.hasOwn(raw.options.find(o=>o.id==='legacy').metrics,'bedCapacity'),false);
 const r=await source.search({...q,filters:{bedCapacity:2},sortMetric:'bedCapacity'},choiceReadAuthority);assert.deepEqual(r.options.map(o=>o.id),['fit']);assert.equal(r.uncertainFilterCount,1);assert.equal(r.lowestTotalCost,null);
 const ranked=await source.search({...q,sortMetric:'bedCapacity'},choiceReadAuthority);assert.deepEqual(ranked.options.map(o=>o.id),['fit','small','legacy']);
 const weighted=await source.search({...q,preferences:{bedCapacity:100}},choiceReadAuthority);assert.equal(weighted.options.at(-1).score,null);assert.equal(weighted.options.at(-1).reasons[0].value,null);
});

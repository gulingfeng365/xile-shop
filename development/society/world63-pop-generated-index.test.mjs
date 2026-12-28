import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
import {populationIndexInfo,resolveGeneratedPopulation,populationIndexRequest} from './world63-pop-generated-index.mjs';
import {markets} from '../../site/city2d-employment.js';
import {projectFormalGeneratedEvents,verifiedFormalPopulationEvents} from './world63-pop-formal-event-projection.mjs';
const epochId='national-initial-world.formal.v2',now=1700000000000,epochAt=now-1000;
const stamp={epochId,epochAt};
const hash=s=>createHash('sha256').update(s).digest('hex');
function gcd(a,b){while(b){const t=a%b;a=b;b=t}return a}
test('25M stable generated references: frozen baseline, exact 296 ranges, all district/sector counts, bidirectional no collision without materializing 25M rows',()=>{
 const info=populationIndexInfo();
 assert.equal(info.population,25000000);assert.equal(info.districts.length,296);assert.equal(info.cityCount,63);assert.equal(info.generatedRowsMaterialized,0);assert.equal(hash(JSON.stringify(populationBaselineV1)),'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 assert.equal(info.districts.reduce((a,d)=>a+d.population,0),25000000);assert.equal(info.districts.reduce((a,d)=>a+d.baselineEmployed,0),11791445);
 let previous=0;const samples=new Set(),byId=new Map(populationBaselineV1.map(x=>[x[0],x]));
 for(const d of info.districts){
  assert.equal(d.ordinalFirst,previous+1);assert.equal(d.ordinalLast-d.ordinalFirst+1,d.population);previous=d.ordinalLast;
  let stride=37;while(gcd(stride,d.population)!==1)stride+=2;assert.equal(gcd(stride,d.population),1);
  const frozen=byId.get(d.district),live=markets.filter(r=>r.id===d.district);
  assert.equal(live.length,12);assert.deepEqual(frozen[3],live.map(r=>[r.key,r.workers,r.slots,r.units]));
  for(const n of new Set([d.ordinalFirst,d.ordinalLast,Math.floor((d.ordinalFirst+d.ordinalLast)/2)])){
   const p=resolveGeneratedPopulation(n,stamp);assert.equal(p.baselineDistrict,d.district);assert.equal(p.ordinal,n);assert.equal(p.registeredCid,null);assert.equal(p.materialized,false);
   assert.equal(p.current.occupation,null);assert.equal(p.initialOccupation.actualAssignment,false);assert.equal(p.household.actualHome,null);
   assert.equal(samples.has(p.populationReference),false);samples.add(p.populationReference);
   assert.deepEqual(p,resolveGeneratedPopulation(n,stamp));
  }
 }
 assert.equal(previous,25000000);
 assert.equal(resolveGeneratedPopulation(25000001,stamp),null);assert.equal(resolveGeneratedPopulation(0,stamp),null);
 assert.notEqual(resolveGeneratedPopulation(1,stamp).populationReference,resolveGeneratedPopulation(1,{epochId,epochAt:epochAt+1}).populationReference);
 const first=info.districts[0].ordinalFirst,last=info.districts[0].ordinalLast;
 assert.equal(resolveGeneratedPopulation(first,stamp).household.reference,resolveGeneratedPopulation(first+2,stamp).household.reference);
 assert.notEqual(resolveGeneratedPopulation(first,stamp).household.reference,resolveGeneratedPopulation(first+3,stamp).household.reference);
 assert.ok(resolveGeneratedPopulation(last,stamp).household.position<resolveGeneratedPopulation(last,stamp).household.modelSize);
 console.log('baselineRows',populationBaselineV1.length,'digest',hash(JSON.stringify(populationBaselineV1)),'sampleIdentityRefs',samples.size);
});
test('actual signed GET population-index route with current formal labour ledger, national and district conservation, no writes',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env,{id,token}=await guest(db);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 const state=create(now);const d=markets.find(r=>r.sector===0);
 state.labour={[d.key]:[0,-5]};state.seeking={[d.id]:5};act(state,id,{type:'shop',firm:6,price:18});
 env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 const orig=env.XILE_DB.prepare;env.XILE_DB.prepare=q=>{assert.doesNotMatch(q,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);return orig(q)};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://fixture.invalid/api/world/world63/society?feed=occupation-population-index';
 const get=(q='',method='GET',signed=true,map=true)=>app.fetch(new Request(base+q,{method,headers:{
 ...(signed?{Cookie:'__Host-xile_session='+token}:{}),...(map?{'X-Xile-Map-Mode':'national-63'}:{})}}),env);
 const before=db.prepare('SELECT total_changes() n').get().n;
 assert.equal((await get('','POST')).status,405);assert.equal((await get('','GET',false)).status,401);assert.equal((await get('','GET',true,false)).status,403);
 for(const q of ['&resident=0','&resident=25000001','&resident=01','&resident=1&district='+d.id,'&resident=1&resident=2','&district=UNKNOWN-D','&feed=occupation'])assert.equal((await get(q)).status,400);
 const whole=await get();assert.equal(whole.status,200);const x=(await whole.json()).populationIndex;
 assert.equal(x.index.population,25000000);assert.equal(x.currentAggregate.population,25000000);
 assert.equal(x.currentAggregate.employed+x.currentAggregate.seeking+x.currentAggregate.unclassified,25000000);
 assert.equal(x.openingEmployment.employed,11791445);
 assert.equal(x.openingEmployment.modelOnly,true);
 assert.equal(x.currentAggregate.seeking,5);assert.equal(x.currentAggregate.employed,11791440);
 const legacy=(await (await get('&resident=1')).json()).populationIndex;
 assert.equal(Object.hasOwn(legacy,'openingOccupation'),false);
 for(const invalid of ['&opening=1','&district='+d.id+'&opening=1','&resident=1&opening=0','&resident=1&opening=1&opening=1'])
  assert.equal((await get(invalid)).status,400);
 const original=(await (await get('&resident=1&opening=1')).json()).populationIndex;
 const {openingOccupation,...unchanged}=original;
 assert.deepEqual(unchanged,legacy);
 assert.ok(original.openingOccupation.unit);
 assert.equal(original.openingOccupation.actualAssignment,false);
 const one=await get('&district='+d.id);assert.equal(one.status,200);assert.equal((await one.json()).populationIndex.currentAggregate.seeking,5);
 for(const n of [1,25000000]){const r=await get('&resident='+n);assert.equal(r.status,200);const q=(await r.json()).populationIndex;assert.equal(q.resident.ordinal,n);assert.equal(q.resident.materialized,false);assert.equal(q.currentAggregate.districts.length,1);}
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
});


test('future formal overlay: preserve far-away permanent source reference and old CID through residence, household and job changes; no duplicate event, real receipt only',()=>{
 const ordinal=25000000,base=resolveGeneratedPopulation(ordinal,stamp),registration={source:'formal-pop-identity-registry-v1',...stamp,ordinal,populationReference:base.populationReference,cid:'existing-cid-9',existingCid:'existing-cid-9',generation:9,revision:7,uniqueVerified:true};
 const event=(revision,type,fields={})=>({source:'formal-pop-verified-event-v1',...stamp,populationReference:base.populationReference,cid:registration.cid,generation:9,requestId:'evt-'+revision,revision,worldMs:now+revision,proofReceipt:'real-receipt-'+revision,type,...fields});
 const a=event(8,'residence',{district:'YD-XL-XLC-YX',homeId:'verified-home'}),h=event(9,'household',{householdId:'verified-household'}),b=event(10,'appointment',{sector:5,employerId:'school-1',roleKey:'teacher',assignmentId:'assignment-1'}),c=event(11,'attendance',{assignmentId:'assignment-1',siteId:'school-door',duty:'on-duty'}),d=event(12,'leave',{assignmentId:'assignment-1'}),e=event(13,'appointment',{sector:4,employerId:'clinic-1',roleKey:'medical',assignmentId:'assignment-2'});
 const q={...stamp,ordinal,registration,events:[a,h,b,b,c,d,e],expectedLastRevision:13};
 assert.equal(projectFormalGeneratedEvents(q),null);
 const out=projectFormalGeneratedEvents(q,verifiedFormalPopulationEvents);
 assert.equal(out.populationReference,base.populationReference);assert.equal(out.ordinal,ordinal);assert.equal(out.baselineDistrict,base.baselineDistrict);assert.equal(out.registeredCid,'existing-cid-9');assert.equal(out.registeredGeneration,9);
 assert.equal(out.current.district,'YD-XL-XLC-YX');assert.equal(out.current.household,'verified-household');assert.equal(out.current.occupation.sector,4);assert.equal(out.current.attendance,null);assert.equal(out.addedPopulation,0);
 assert.deepEqual(out,projectFormalGeneratedEvents(q,verifiedFormalPopulationEvents));
 for(const bad of [{...q,registration:{...registration,cid:'overwrite-attempt'}},{...q,events:[a,h,b,{...b,sector:4},c,d,e]},{...q,events:[a,b,c,d,e]},{...q,events:[a,h,b,{...c,assignmentId:'wrong'},d,e]}])assert.equal(projectFormalGeneratedEvents(bad,verifiedFormalPopulationEvents),null);
 assert.equal(resolveGeneratedPopulation(ordinal,stamp).current.occupation,null);
});

test('occupied baseline positions map to one unit and seat, never to a current appointment',async()=>{
 const {openingEmployment,openingOccupationSlot,attachPublicAdultGate}=await import('./world63-pop-generated-index.mjs');
 const {establishmentForWorker,establishment}=await import('../../site/city2d-employment.js');
 const country=openingEmployment();
 assert.equal(country.employed,11791445);
 assert.equal(country.vacant,887518);
 assert.equal(country.units,768678);
 assert.equal(country.actualAssignment,false);
 assert.equal(openingOccupationSlot(0),null);
 assert.equal(openingOccupationSlot(25000001),null);
 for(const row of markets){
  let staff=0;
  for(let i=0;i<row.units;i++){
   const firm=establishment(row.key,i);
   if(!firm.staff)continue;
   for(const j of [0,firm.staff-1]){
    const found=establishmentForWorker(row.key,staff+j);
    if(found?.firm?.id!==firm.id||found.seat!==j)assert.fail('position-prefix '+row.key);
   }
   staff+=firm.staff;
  }
  assert.equal(staff,row.workers);
  assert.equal(establishmentForWorker(row.key,staff),null);
 }
 for(const d of populationIndexInfo().districts){
  const summary=openingEmployment(d.district);
  assert.equal(summary.employed,d.baselineEmployed);
  for(const n of [d.ordinalFirst,d.ordinalLast,d.ordinalFirst+1]){
   const p=resolveGeneratedPopulation(n,stamp),j=openingOccupationSlot(n);
   if(p.initialOccupation.status==='unclassified'){assert.equal(j,null);continue}
   assert.ok(j.post>0&&j.unit&&j.duty);
   assert.equal(j.title,p.initialOccupation.roleTitle);
   assert.equal(j.sector,p.initialOccupation.sector);
   assert.equal(j.district,p.baselineDistrict);
   for(const resident of [{...p,materialized:true},{...p,current:{age:13}},{...p,current:{occupation:{roleKey:'base:1'}}}]){
    assert.equal(attachPublicAdultGate({resident,openingOccupation:j}).openingOccupation,null);
   }
  }
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {attachLifeReport,selectLifeReport,lifeReportMode,lifeNamespace,lifeCalendar,lifeMetrics} from './world63-national-life-report.mjs';
import {publicLifeHash,validLifeClosure} from './world63-national-life-closure.mjs';
import {lifeFamilyMode} from './world63-national-life-family.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';
const unit=86400000,epochAt=1700000000000;
const hash=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
const share=(n,d)=>Math.floor(n*d.ordinalLast/25000000)-Math.floor(n*(d.ordinalFirst-1)/25000000);
const catalogue={format:'national-life-source-v2',policy,kernelSha:'c'.repeat(64),
 rows:populationIndexInfo().districts.map((d,i)=>({...d,digest:hash(i),settlements:61+Number(i<82),employed:d.baselineEmployed,
  units:share(768678,d),jobs:share(12678963,d),households:share(13227834,d)}))};
const root=hash(catalogue);
const start=lifeCalendar(epochAt,epochAt).start;
const scope={epochId:'national-initial-world.formal.v2',epochAt,worldVersion:7,root,processedWorldMs:start+unit*3+1};
const result={...scope,asOfWorldMs:scope.processedWorldMs,readOnly:true,index:populationIndexInfo()};
function sample(){
 const rows=catalogue.rows.map(d=>{
  const {district,population,households,employed:e}=d,minor=share(5823567,d),retired=share(2761857,d);
  return {...Object.fromEntries(lifeMetrics.map(k=>[k,0])),district,population,households,minor,retired,
   employed:e,employedNow:e,worked:e,paidShifts:e,portions:2*population-minor,earned:e*12,commuteLegs:2*e,jobseekers:population-e-minor-retired,privateId:'never-release'};
 });
 const totals=Object.fromEntries(lifeMetrics.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
 return {...scope,modelOnly:true,day:3,through:start+3*unit,closedHash:'1'.repeat(64),rows,totals};
}
async function fixture(){
 const report=sample(),t=report.totals;
 const totals={...t,formal:false,complete:true,day:3,cities:63,districts:296,settlements:18138,units:768678,jobs:12678963,
  workingAge:16414576,retailSupport:0,paidShifts:t.worked,fedPeople:t.population,portions:2*t.population-t.minor,bought:0,cash:t.earned,
  businessCash:0,inventory:0,unmet:0,stockGap:0,unaffordable:0,pantry:0,productionTax:0,residentReturn:0,sent:0,
  received:0,freightPaid:0,freightEarned:0,openingCash:0,openingBusiness:t.earned,walkOnly:t.worked,busLegs:0};
 const closed={root,day:3,periodIncome:t.earned*3,lastMonth:null,plan:'d'.repeat(64),publicHash:await publicLifeHash(t,report.rows),totals,
  audit:{day:3,verifiedBefore:true,verifiedReturnOrder:true,counts:{...totals,people:t.population,employed:t.employedNow}},
  entries:report.rows.map((r,i)=>({district:r.district,hash:hash(r.district),
   streetHash:hash('street/'+r.district),settlements:catalogue.rows[i].settlements})),nextTransfers:[]};
 const target=report.rows.at(-1),entry=closed.entries.at(-1);
 closed.entries[0].settlements+=entry.settlements-1;
 entry.settlements=1;
 const street={day:3,district:target.district,checkpoint:entry.hash,
  places:[{...target,id:'local',name:'本区',districtId:target.district,day:3,bought:0,walkOnly:target.worked,
   shopWalk:15,flows:[[480,720,30,target.worked,'local']],rides:[],visits:[]}]};
 entry.streetHash=hash(street);
 const progress={...scope,day:4,offset:0,clockRevision:2};
 const link=()=>{
  progress.closedHash=report.closedHash=hash(closed);
  progress.reportHash=hash(report);
 };
 link();
 return {progress,report,closed,street,link};
}
function environment(q,change=x=>x){
 const prefix=lifeNamespace(scope,root),keys=['progress','reports/3','national-life/'+root+'/3/complete',
  'national-life/'+root+'/3/street/'+q.street?.district];
 const reads=[];
 const archive={reads,async get(key){
  reads.push(key);
  const obj=[q.progress,q.report,q.closed,q.street][keys.indexOf(key.slice(prefix.length))];
  if(!key.startsWith(prefix)||!obj)return null;
  const raw=new TextEncoder().encode(JSON.stringify(obj));
  return change({etag:hash(obj),customMetadata:{digest:hash(obj)},size:raw.length,arrayBuffer:()=>raw.buffer},key);
 }};
 return {SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_NATIONAL_LIFE_ARCHIVE:archive,WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_VIEW:lifeReportMode};
}
test('the publication calendar starts with the next full local day, never a partial shift',()=>{
 assert.ok(start>epochAt&&start<epochAt+unit);
 assert.equal(lifeCalendar(epochAt,start+unit-1).days,0);
 assert.equal(lifeCalendar(epochAt,start+unit).days,1);
 assert.deepEqual(lifeCalendar(start,start),{start,days:0});
 assert.equal(lifeCalendar(start,start-1),null);
});
test('report requires a completed current day, unique ordered districts and matching headcounts and travel',()=>{
 const report=sample(),a=selectLifeReport(report,scope);
 assert.equal(a.population,25000000);
 assert.equal(a.employed,11791445);
 assert.equal(a.commuteLegs,23582890);
 assert.equal(a.actualAssignment,false);
 for(const patch of [x=>x.rows.pop(),x=>x.rows[2]=x.rows[0],x=>x.rows[1].worked++,x=>x.rows[0].employed++,
  x=>x.totals.hungry++,x=>x.epochAt++,x=>x.worldVersion++,x=>x.through--,x=>x.root='f'.repeat(64)]){
  const c=structuredClone(report);patch(c);
  assert.equal(selectLifeReport(c,scope),null);
 }
 // Coherent totals alone cannot validate zero homes, phantom spending
 // or wages without corresponding work.
 for(const change of [r=>r.households=0,r=>r.spent=10,r=>r.earned=0,r=>r.retailSupport++,
  r=>r.newHires=r.employedNow+1,r=>r.paidShifts--,r=>r.portions--,r=>r.stockGap++,r=>r.jointPacks++]){
  const c=sample();change(c.rows[0]);
  for(const k of lifeMetrics)c.totals[k]=c.rows.reduce((n,r)=>n+r[k],0);
  assert.equal(selectLifeReport(c,scope),null);
 }
 for(const dt of [-unit,unit])assert.equal(selectLifeReport(report,{...scope,processedWorldMs:scope.processedWorldMs+dt}),null);
 assert.equal(selectLifeReport(report,scope,'unknown'),null);
});
test('a single private aggregate is optional and never attaches to a resident lookup',async()=>{
 const q=await fixture(),env=environment(q);
 const district=result.index.districts.at(-1);
 const r=await attachLifeReport(env,{...result,index:undefined,district});
 assert.equal(r.modelDay.population,district.population);
 assert.equal(r.modelDay.district,district.district);
 assert.equal(r.modelDay.privateId,undefined);
 assert.equal(r.modelDay.places[0].id,'local');
 assert.equal(r.modelDay.places[0].privateId,undefined);
 assert.equal((await attachLifeReport(environment(q),result)).modelDay.places,undefined);
 assert.equal((await attachLifeReport(env,result)).modelDay.population,25000000);
 const resident={...result,resident:{ordinal:4}};
 assert.equal(env.WORLD63_NATIONAL_LIFE_ARCHIVE.reads.length,7);
 assert.equal(await attachLifeReport(env,resident),resident);
 assert.equal(env.WORLD63_NATIONAL_LIFE_ARCHIVE.reads.length,7);
 assert.equal(await attachLifeReport(environment(q,x=>({...x,size:x.size+1})),result),result);
 assert.equal(await attachLifeReport(environment(q,x=>({...x,customMetadata:{digest:'a'.repeat(64)}})),result),result);
 for(const field of Object.keys(env)){
  const off=environment(q),reads=off.WORLD63_NATIONAL_LIFE_ARCHIVE.reads;delete off[field];
  assert.equal(await attachLifeReport(off,result),result);assert.equal(reads.length,0);
 }
});

test('a street group cannot point to a different district, shift, checkpoint or passenger manifest',async()=>{
 const district=result.index.districts.at(-1),input={...result,index:undefined,district};
 for(const wrong of [r=>r.flows[0][3]++,r=>r.flows[0][4]='elsewhere',r=>r.day++,r=>r.districtId='elsewhere',
  r=>r.shopWalk=0,r=>r.visits=[[1090,1]],r=>r.busRiders=1,r=>r.rides=[[0,1,[420,430,435,445,450],[720,730,735,745,750]]],
  r=>r.flows[0].push('private'),r=>r.households++,r=>r.worked++,r=>r.shoppers++,
  (r,q)=>q.street.checkpoint='0'.repeat(64),(r,q)=>q.street.places.push(r)]){
  const q=await fixture();wrong(q.street.places[0],q);
  q.closed.entries.at(-1).streetHash=hash(q.street);
  q.link();
  assert.equal(await attachLifeReport(environment(q),input),input);
 }
});
test('incomplete closing records, inconsistent cash, false advances or mixed district reports are rejected',async()=>{
 const {closed}=await fixture(),head={root,day:3};
 assert.equal(validLifeClosure(closed,head),true);
 for(const change of [c=>delete c.audit,c=>c.audit.verifiedBefore=false,c=>c.audit.verifiedReturnOrder=false,
  c=>c.totals.openingBusiness++,c=>c.entries[1].hash=c.entries[0].hash,c=>c.entries.reverse(),
  c=>c.audit.counts.spent++,c=>{c.audit.counts.retailSupport=c.totals.retailSupport=1},
  c=>{c.audit.counts.cash=--c.totals.cash;c.audit.counts.businessCash=++c.totals.businessCash},c=>c.nextTransfers=[{from:'x',to:'y',meals:6,price:48,km:0}],
  c=>delete c.publicHash,c=>c.plan=null,c=>c.totals.day++]){
  const c=structuredClone(closed);change(c);assert.equal(validLifeClosure(c,head),false);
 }
 for(const change of [q=>delete q.report,q=>delete q.closed,q=>delete q.progress,
  q=>q.progress.offset++,q=>q.progress.day++,q=>q.progress.reportHash='a'.repeat(64),
  q=>q.progress.closedHash='b'.repeat(64),q=>q.progress.worldVersion++,q=>q.progress.processedWorldMs++,
  q=>{q.report.rows[0].earned--;q.report.rows[1].earned++;q.link()},
  q=>{q.closed.audit.verifiedBefore=false;q.link()},
  q=>{q.closed.totals.earned++;q.closed.audit.counts.earned++;q.link()}]){
  const q=await fixture();change(q);
  assert.equal(await attachLifeReport(environment(q),result),result);
 }
 for(const field of ['SOCIETY','WORLD63_OWNER_ROLLOUT','WORLD63_DUAL_PHASE','WORLD63_NATIONAL_LIFE_VIEW']){
  const q=await fixture(),env=environment(q,f=>{delete env[field];return f});
  assert.equal(await attachLifeReport(env,result),result);
  assert.equal(env.WORLD63_NATIONAL_LIFE_ARCHIVE.reads.length,1);
 }
});

test('a host must confirm the previous report and clock before returning current or starting another day',async()=>{
 const {createNationalLifeHost,nationalLifeHostAuthority}=await import('./world63-national-life-host.mjs');
 const clock={...scope,ok:true,source:'formal-committed-processed-clock-v1',clockRevision:2,paused:false,
  readyForActualActivities:true,authoritativeWorldMs:scope.processedWorldMs};
 const q=await fixture(),archive=environment(q).WORLD63_NATIONAL_LIFE_ARCHIVE;
 let writes=0,loads=0,clocks=0;
 archive.put=()=>writes++;
 const opts={...scope,archive,catalogue,enabled:true,loadSource:()=>loads++,readProcessedClock:()=>{clocks++;return clock}};
 const host=await createNationalLifeHost(opts,nationalLifeHostAuthority);
 assert.equal((await host.step()).code,'current');
 assert.equal(archive.reads.length,3);
 q.progress.clockRevision++;assert.equal((await host.step()).code,'clock-behind-simulation');q.progress.clockRevision--;
 const closed=q.closed;delete q.closed;
 assert.equal((await host.step()).ok,false);
 q.closed=closed;delete q.report;
 assert.equal((await host.step()).ok,false);
 clock.processedWorldMs+=unit;clock.authoritativeWorldMs+=unit;
 assert.equal((await host.step()).ok,false);
 assert.equal(loads+writes,0);
 archive.get=()=>{opts.enabled=false;return null};
 clock.processedWorldMs=clock.authoritativeWorldMs=epochAt;
 assert.equal((await host.step()).ok,false);
 const before=clocks;
 assert.equal((await host.step()).ok,false);assert.equal(clocks,before);
});

test('an interrupted publication reuses the earlier immutable report and confirms its exact progress CAS',async()=>{
 // Simulate only the archive and the committed clock. The host itself
 // closes all 37 synthetic groups and links the actual published bytes.
 const {createNationalLifeHost,nationalLifeHostAuthority}=await import('./world63-national-life-host.mjs');
 const {placeCounts,districtCounts}=await import('./offline-district-cycle/national-kernel.mjs');
 const prefix=lifeNamespace(scope,root),objects=new Map(),day=1,plan=hash([root,day,null,[]]);
 const cursor=prefix+'progress',publication=prefix+'reports/1',dir=prefix+'national-life/'+root+'/1/';
 const clock={...scope,ok:true,source:'formal-committed-processed-clock-v1',clockRevision:2,paused:false,
  processedWorldMs:start+unit,readyForActualActivities:true,authoritativeWorldMs:start+unit};
 function save(k,v){
  const bytes=new TextEncoder().encode(JSON.stringify(v));
  objects.set(k,{etag:hash(v),customMetadata:{digest:hash(v)},size:bytes.length,arrayBuffer:()=>bytes.buffer});
 }
 save(cursor,{...scope,day,offset:296,closedHash:null,reportHash:null,processedWorldMs:clock.processedWorldMs,clockRevision:2});
 const {rows}=sample();
 const entries=rows.map((r,i)=>{
  const {district}=r,d=catalogue.rows[i];
  const report={...Object.fromEntries([...placeCounts,...districtCounts].map(k=>[k,0])),...r,
   city:d.city,units:d.units,jobs:d.jobs,day,workingAge:r.population-r.minor-r.retired,walkOnly:r.worked,
   paidShifts:r.worked,fedPeople:r.population,portions:2*r.population-r.minor,cash:r.earned,openingBusiness:r.earned,
   tasks:Array.from({length:12},()=>[0,0,0,0,0])};
  const counts={...Object.fromEntries(Object.entries(report).filter(([,v])=>Number.isSafeInteger(v))),
   people:r.population,employed:r.employedNow,districts:1,settlements:d.settlements};
  return {district,hash:hash(district),streetHash:hash('street/'+district),settlements:d.settlements,report,audit:{district,day,verifiedBefore:true,verifiedReturnOrder:true,counts}};
 });
 for(let group=0;group<37;group++){
  const batch=entries.slice(8*group,8*group+8);
  const periodIncome=batch.reduce((sum,e)=>sum+e.report.earned,0);
  save(dir+'group-'+group,{root,plan,day,group,entries:batch,periodIncome});
 }
 let attempts=0;
 const archive={get:k=>objects.get(k),put(k,bytes,{onlyIf}){
  if(onlyIf.etagDoesNotMatch==='*'&&objects.has(k))return null;
  if(k===cursor&&(onlyIf.etagMatches!==objects.get(k).etag||!attempts++))return null;
  save(k,JSON.parse(new TextDecoder().decode(bytes)));
  if(k===cursor)throw Error('lost progress response');
  return objects.get(k);
 }};
 const host=await createNationalLifeHost({...scope,archive,catalogue,enabled:true,loadSource:()=>null,readProcessedClock:()=>clock},
  nationalLifeHostAuthority);
 assert.equal((await host.step()).ok,false);
 const first=objects.get(publication);
 assert.ok(first);
 const env={...environment({}),WORLD63_NATIONAL_LIFE_ARCHIVE:archive};
 const query={...result,asOfWorldMs:start+unit};
 assert.equal(await attachLifeReport(env,query),query);
 clock.worldVersion++;
 const replay=await host.step();
 assert.equal(replay.code,'national-day-closed');assert.equal(replay.recovered,true);
 assert.equal(objects.get(publication),first);
 assert.equal((await host.step()).code,'current');
 assert.equal((await attachLifeReport(env,{...query,worldVersion:clock.worldVersion})).modelDay.day,1);
});

test('household reading rechecks the exact district seal, permissions and day after the private service replies',async()=>{
 const district=result.index.districts.at(-1),input={...result,index:undefined,district},place='YD-TEST/main/0001';
 const query={place,local:1,day:3};
 const q=await fixture(),row=q.street.places[0];
 row.id=row.flows[0][4]=place;
 q.closed.entries.at(-1).streetHash=hash(q.street);q.link();
 const family={...query,first:1,modelOnly:true,district:district.district,homeType:'house',
  closingCash:2,pantry:0,earned:0,served:1,receipt:{openingCash:2,openingPantry:1,spent:0,bought:0,
   packSales:0,mealSales:0,mealAid:0,otherPortions:0,order:null,
   benefit:0,donated:0,received:0,incoming:0,joint:null},members:[
    {local:1,ageGroup:'retired',labourStatus:'retired',occupation:null,openingOccupation:null,work:null,openingWork:null,event:null,
     openingPocket:2,pocket:2,lunch:null,earned:0,paidShifts:0,servings:1,buyer:false,daysWithoutFood:0,timeline:[[0,480,'home','home'],
      [480,960,'retired','home'],[960,1085,'home','home'],[1085,1100,'preparing','home'],
      [1100,1125,'dinner','home'],[1125,1440,'home','home']]}]};
 let calls=0,last,alter=()=>{};
 const env=environment(q);
 env.WORLD63_NATIONAL_LIFE_READER={readHousehold:async request=>{
  calls++;last=request;
  const out={...request,family:structuredClone(family)};
  out.family.extraneousId='secret';alter(out);
  return out;
 }};
 assert.equal((await attachLifeReport(env,input)).modelDay.householdLookup,undefined);
 assert.equal(await attachLifeReport(env,input,query),input);
 env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS=lifeFamilyMode;
 assert.equal((await attachLifeReport(env,input)).modelDay.householdLookup,true);
 for(const bad of [{local:row.population+1},{local:0},{local:1.5},{place:'YD-X/main/0001'},{day:2}]){
  assert.equal(await attachLifeReport(env,input,{...query,...bad}),input);
 }
 assert.equal(calls,0);
 const {modelDay}=await attachLifeReport(env,input,query);
 assert.deepEqual(last,{epochId:scope.epochId,epochAt,root,closedHash:q.progress.closedHash,district:district.district,...query});
 assert.deepEqual(modelDay.household,family);
 assert.equal(modelDay.places,undefined);
 for(alter of [a=>a.root='f'.repeat(64),a=>a.closedHash='f'.repeat(64),a=>a.epochAt++,
  a=>a.family.local++,a=>a.family.members[0].openingPocket++,a=>a.family.members[0].pocket++,
  a=>delete a.family.receipt.packSales,a=>a.family.receipt.mealAid++,a=>a.family.closingCash++,a=>a.family.district='other',a=>a.family.day++,
  ()=>{throw Error('service offline')},()=>{env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS='off'},
  ()=>{q.progress.offset++}]){
  env.WORLD63_NATIONAL_LIFE_HOUSEHOLDS=lifeFamilyMode;
  assert.equal(await attachLifeReport(env,input,query),input,String(alter));
 }
 assert.equal(calls,15);
});

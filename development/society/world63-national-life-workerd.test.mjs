// Isolated Workerd test bridge. No test route or credentials are bundled
// with the host module. Both the bucket and every object are temporary.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

import {streetSchedule,streetMotion} from '../../site/city2d-national-life-motion.js';
import {followsJourney} from './world63-national-life-traveller.mjs';

const dir=process.env.NATIONAL_LIFE_BUILD;
test('Worker settles all residents by district, restarts, seals groups and balances the complete country',
 {skip:!dir||!process.env.MINIFLARE_PACKAGE},async t=>{
 const read=name=>readFileSync(join(dir,name));
 const code=read('national-life.mjs'),catalogue=read('catalogue.json'),{root,sha256}=JSON.parse(read('manifest.json'));
 assert.equal(createHash('sha256').update(code).digest('hex'),sha256);
 assert.equal(createHash('sha256').update(catalogue).digest('hex'),root);
 const manifest=JSON.parse(read('manifest.json'));
 assert.equal(JSON.parse(catalogue).kernelSha,manifest.kernelSha);
 const owner=read(manifest.owner);
 assert.equal(createHash('sha256').update(owner).digest('hex'),manifest.ownerSha256);
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE));
 const epochAt=Math.floor((1700000000000+28800000)/86400000)*86400000-28800000-86400000;
 const epochId='national-initial-world.formal.v2';
 const entry=`import {createNationalLife,nationalLifeAuthority,createNationalLifeHost,nationalLifeHostAuthority} from './national-life.mjs';
 const catalogue=${catalogue.toString()};
 export default {async fetch(request,env){
  try{
   const [op,d,x]=new URL(request.url).pathname.slice(1).split('/');
   const input=new Uint8Array(await request.arrayBuffer()),day=Number(d);
   if(op==='family')return Response.json(await env.FAMILY.readHousehold(JSON.parse(new TextDecoder().decode(input))));
   const cfg={root:'${root}',catalogue,archive:env.TEST_ONLY,enabled:true,
    allowProgress:['advance','seal','close'].includes(op),loadSource:async()=>input};
   if(op==='wrong-build'){
    const other={...catalogue,kernelSha:'0'.repeat(64)};
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(other)));
    const root=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    await createNationalLife({...cfg,root,catalogue:other},nationalLifeAuthority);
    return Response.json({wrongBuild:true});
   }
   if(op==='step'){
    let checks=0;
    const epochAt=${epochAt},epochId='${epochId}',now=1700000000000;
    const readProcessedClock=async()=>{
     const paused=x==='paused'||(x==='interrupted'&&++checks===2);
     const time=x==='rewind'?epochAt:now;
     return {ok:true,epochId,epochAt,source:'formal-committed-processed-clock-v1',worldVersion:7,
      clockRevision:2,processedWorldMs:time,authoritativeWorldMs:time+1000,paused,readyForActualActivities:!paused};
    };
    // Force both invocations to start from the same stale progress snapshot
    // even when Workerd serializes the two incoming requests. All writes
    // and the second read use the real bucket and its original CAS.
    let firstRead=x==='race';
    if(firstRead)cfg.archive={
     get(k){
      if(firstRead&&k.endsWith('/progress')){firstRead=false;return null}
      return env.TEST_ONLY.get(k);
     },
     put:(...args)=>env.TEST_ONLY.put(...args)
    };
    const host=await createNationalLifeHost({...cfg,epochId,epochAt,readProcessedClock},nationalLifeHostAuthority);
    return Response.json(await host.step());
   }
   if(op==='dinner-samples'){
    const prefix='national-life-v1/${epochId}/${epochAt}/${root}/';
    cfg.archive={get:key=>env.TEST_ONLY.get(prefix+key)};
   }
   const service=await createNationalLife(cfg,nationalLifeAuthority);
   let data;
   if(op==='seal')data=await service.seal(day,Number(x));
   else if(op==='advance')data=await service.advance(day,x);
   else if(op==='close')data=await service.close(day);
   else if(op==='summary')data=await service.readDay(day);
   else if(op==='dinner-samples'){
    // Locate four actual transactions in a single decoded district. Only
    // the local ordinals leave the test fixture, never a raw receipt.
    const row=catalogue.rows.find(r=>r.district===x),district=await service.openDistrict(day,x);
    const area=district.streetGroups()[0];
    const found={};
    for(let local=1;local<=Math.min(area.population,25000);){
     const family=district.household(row.ordinalFirst+local-1,1080);
     const kind=family.receipt.order?.kind;
     if(kind&&(!found[kind]||kind==='restaurant'&&family.members.length>1)){
      found[kind]=local;
      if(Object.keys(found).length===4&&family.members.length>1&&kind==='restaurant')break;
     }
     local+=family.members.length;
    }
    data=found;
   }
   else if(op==='inspect'){
    if(service.advance||service.close)throw Error('read-only');
    const slot=Number(x),id=service.districtOf(slot),district=await service.openDistrict(day,id);
    data={id,household:district.household(slot,600),places:district.streetGroups().length};
   }else throw Error('unsupported-test');
   return Response.json(data);
  }catch(e){return Response.json({error:e.message,reason:e.stack?.slice(0,700)},{status:409})}
 }};`;
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  workers:[{
   name:'driver',compatibilityDate:'2025-04-01',r2Buckets:{TEST_ONLY:'model',INPUTS:'inputs'},modulesRoot:dir,
   serviceBindings:{FAMILY:{name:'reader',entrypoint:'NationalLifeHouseholds'}},
   modules:[{type:'ESModule',path:join(dir,'entry.mjs'),contents:entry},
    {type:'ESModule',path:join(dir,'national-life.mjs'),contents:code.toString()}]
  },{
   name:'reader',compatibilityDate:'2025-04-01',r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'model',WORLD63_NATIONAL_LIFE_INPUTS:'inputs'},
   bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
    WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_HOUSEHOLDS:'owner-approved-model-households-v1',
    WORLD63_NATIONAL_LIFE_SOURCE:root},
   modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,manifest.owner),contents:owner.toString()},
    {type:'ESModule',path:join(dir,'national-life.mjs'),contents:code.toString()}]
  }]});
 t.after(()=>mf.dispose());
 const call=async(path,district,negative=false,query)=>{
  const response=await mf.dispatchFetch('https://life.invalid/'+path,{method:'POST',
   body:query?JSON.stringify(query):district?read('districts/'+district+'.json'):''});
  const raw=await response.text();
  assert.equal(response.status,negative?409:200,path+' '+raw.slice(0,800));
  return JSON.parse(raw);
 };
 const {rows}=JSON.parse(catalogue),first=rows[0].district,last=rows.at(-1).district;
 assert.equal(rows.length,296);
 assert.equal((await call('wrong-build/0',null,true)).error,'different-life-kernel');
 const opening=await call('inspect/0/25000000',last);
 assert.equal(opening.household.members.length,4);
 assert.equal(opening.household.members.filter(x=>x.job).length,2);
 assert.equal(opening.places,0);
 await call('close/1',null,true);
 await call('seal/1/0',null,true);
 await call('advance/1/'+first,last,true);
 await call('advance/2/'+first,first,true);
 const pair=await Promise.all([0,1].map(()=>call('advance/1/'+first,first)));
 assert.equal(pair[0].hash,pair[1].hash);
 assert.equal(pair.filter(x=>x.replayed).length,1);
 await call('inspect/1/1',first,true);
 if(process.env.NATIONAL_LIFE_HOST==='1'){
  assert.equal((await call('step/0/paused')).code,'clock-unavailable');
  assert.equal((await call('step/0/interrupted',first)).code,'clock-changed');
  const both=await Promise.all([0,1].map(()=>call('step/0/race',first)));
  assert.ok(both.every(x=>x.ok&&x.offset===1),JSON.stringify(both));
  assert.equal(both.filter(x=>x.recovered).length,1);
  assert.equal((await call('step/0/rewind')).code,'clock-behind-simulation');
  const bucket=await mf.getR2Bucket('TEST_ONLY','driver');
  const key='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/reports/1';
  for(let i=1;i<rows.length;i++){
   const response=await call('step/0/ready',rows[i].district);
   assert.equal(response.code,'district-settled',i+' '+JSON.stringify(response));
   assert.equal(response.offset,i+1);
   if(i%64===63)console.log('host committed',i+1,'districts');
  }
  assert.equal(await bucket.get(key),null);
  assert.equal((await call('step/0/ready')).code,'national-day-closed');
  assert.equal((await call('step/0/ready')).code,'current');
  const report=await bucket.get(key),raw=await report.text();
  assert.equal(createHash('sha256').update(raw).digest('hex'),report.customMetadata.digest);
  const {totals,rows:districts}=JSON.parse(raw);
  assert.equal(districts.length,296);
  assert.equal(totals.population,25000000);
  assert.equal(totals.employed,11791445);
  assert.equal(totals.employedNow,11791445);
  const streetPath=d=>'national-life/'+root+'/1/street/'+d;
  const prefix=key.slice(0,-'reports/1'.length);
  const closed=JSON.parse(await (await bucket.get(prefix+'national-life/'+root+'/1/complete')).text());
  const places=new Set();
  const busiest=rows.reduce((a,b)=>a.population>b.population?a:b).district;
  for(const e of closed.entries){
   const file=await bucket.get(prefix+streetPath(e.district));
   const text=await file.text();
   assert.equal(createHash('sha256').update(text).digest('hex'),e.streetHash);
   assert.doesNotMatch(text,/"(?:slots|seatFirst|vehicleId|holders|cash|door|ordinal|members)":/);
   const view=JSON.parse(text);
   assert.equal(view.places.length,e.settlements);
   for(const p of view.places){
    assert.equal(p.districtId,e.district);assert.equal(p.commuteLegs,2*p.worked);
    assert.equal(p.flows.reduce((s,f)=>s+f[3],0),p.worked);
    assert.equal(p.visits.reduce((s,v)=>s+v[1],0),p.shoppers);
    assert.equal(p.rides.reduce((s,r)=>s+r[1],0),p.busRiders);
    places.add(p.id);
   }
  }
  assert.equal(places.size,18138);
  t.diagnostic('verified '+places.size+' distinct public street groups in 296 districts');
  // Exercise the private, read-only RPC against the same two R2 buckets.
  // Check both ends of the largest settlement and the last national slot.
  const family=payload=>call('family',null,false,payload);
  const inputStore=await mf.getR2Bucket('INPUTS','driver'),samples=[];
  const journeys=[],dinners=[];
  const inputs='national-life-inputs/'+root+'/';
  await inputStore.put(inputs+'catalogue.json',catalogue);
  for(const id of [first,busiest,last]){
   const file='districts/'+id+'.json';
   await inputStore.put(inputs+file,read(file));
   const {places:list}=JSON.parse(await (await bucket.get(prefix+streetPath(id))).text());
   for(const p of [list[0],list.at(-1)])for(const local of [1,p.population]){
    const query={epochId,epochAt,root,day:1,district:id,place:p.id,local,closedHash:report.customMetadata.digest};
    assert.equal(await family(query),null);
    query.closedHash=JSON.parse(raw).closedHash;
    const answer=await family(query);
    assert.ok(answer,'missing family '+JSON.stringify(query));
    assert.equal(answer.closedHash,query.closedHash);
    assert.equal(answer.family.place,p.id);
    assert.equal(answer.family.local,local);
    assert.ok(answer.family.members.some(m=>m.local===local));
    assert.doesNotMatch(JSON.stringify(answer),/"(?:cid|slot|partnerBuyer|vehicleId|seat|employer|door|worldMs|coordinates)":/);
    assert.equal(await family({...query,local:p.population+1}),null);
    samples.push({query,answer});
   }
   if(id===first||id===busiest){
    const found=await call('dinner-samples/1/'+id,id);
    for(const [kind,local] of Object.entries(found)){
     const query={epochId,epochAt,root,day:1,district:id,place:list[0].id,local,closedHash:JSON.parse(raw).closedHash};
     const answer=await family(query);
     assert.equal(answer?.family?.receipt?.order?.kind,kind);
     dinners.push({query,answer});
    }
   }
   if(id===last)continue;
   const p=list.find(p=>p.busRiders),schedule=streetSchedule(p);
   const [start,end,walk]=schedule.flows.find(f=>f[5]>0);
   const firstLeg=p.rides.find(r=>r[2][2]===schedule.stops[0])[2];
   const [leave,queue,board,alight,arrive]=firstLeg;
   const shop=p.visits[0][0];
   const dinnerGroups=new Map();
   for(const minute of [1020,1050,1080,1110]){
    for(const {group,meal} of streetMotion(p,schedule,minute).motion)if(meal&&!dinnerGroups.has(meal)){
     dinnerGroups.set(meal,{group,minute});
    }
   }
   for(const {group,minute} of dinnerGroups.values()){
    const query={epochId,epochAt,root,day:1,district:id,place:p.id,minute,group,after:0,closedHash:JSON.parse(raw).closedHash};
    const answer=await family(query);
    assert.ok(answer&&followsJourney(answer.family,query),'dinner trip '+group);
    assert.equal(answer.family.receipt.incomeDays,1);
    assert.equal(await family({...query,minute:minute+60}),null);
    journeys.push({query,answer});
   }
   const points=[[start-1,'walk:'],[end,'walk:'],[shop,'shop:'],[shop+59,'shop:'],[board,'ride:bus:']];
   if(leave<queue)points.push([leave,'ride:enter:']);
   if(queue<board)points.push([queue,'ride:waiting:']);
   if(alight<arrive)points.push([alight,'ride:exit:']);
   for(const [minute,kind] of points){
    const scene=streetMotion(p,schedule,minute);
    const marker=[...scene.buses.values(),...scene.motion].find(m=>m.group.startsWith(kind));
    assert.ok(marker,kind+' '+minute);
    const query={epochId,epochAt,root,day:1,district:id,place:p.id,minute,group:marker.group,after:0,
     closedHash:JSON.parse(raw).closedHash};
    const answer=await family(query);
    assert.ok(answer,'missing movement '+JSON.stringify(query));
    assert.ok(followsJourney(answer.family,query));
    assert.deepEqual(answer.journey,{minute,group:query.group,after:0});
    journeys.push({query,answer});
    if(kind==='ride:bus:'){
     const next={...query,after:answer.family.local},second=await family(next);
     assert.ok(second&&second.family.local>next.after);
     assert.ok(followsJourney(second.family,next));
     journeys.push({query:next,answer:second});
     for(const patch of [{after:p.population},{minute:alight},{local:1},{group:'shop:1080'}])
      assert.equal(await family({...query,...patch}),null);
    }
   }
  }
  assert.deepEqual([...new Set(journeys.filter(r=>r.query.group.startsWith('meal:')).map(r=>r.query.group.split(':')[1]))].sort(),
   ['community','courier','market','restaurant']);
  assert.deepEqual([...new Set(dinners.map(r=>r.answer.family.receipt.order.kind))].sort(),
   ['community','cooking','delivery','restaurant']);
  assert.equal(samples.at(-1).answer.family.members.length,4);
  assert.equal(samples.at(-1).answer.family.members.filter(m=>m.openingOccupation).length,2);
  t.diagnostic('private RPC checked '+samples.length+' household boundaries and '+journeys.length+' street selections');
  const example=samples[0].query;
  for(const patch of [{day:2},{district:last},{place:'../escape'},{epochAt:epochAt-1},{root:'0'.repeat(64)}])
   assert.equal(await family({...example,...patch}),null);
  if(process.env.NATIONAL_LIFE_SAVE_REPORT){
   writeFileSync(process.env.NATIONAL_LIFE_SAVE_REPORT+'.families.json',JSON.stringify([...samples,...journeys,...dinners]),{flag:'wx'});
   const objects={};
   for(const path of ['progress','reports/1','national-life/'+root+'/1/complete',streetPath(first),streetPath(busiest),streetPath(last)]){
    const file=await bucket.get(prefix+path),body=await file.text();
    assert.equal(createHash('sha256').update(body).digest('hex'),file.customMetadata.digest);
    objects[prefix+path]=body;
   }
   writeFileSync(process.env.NATIONAL_LIFE_SAVE_REPORT,JSON.stringify(objects),{flag:'wx'});
  }
 }
 const days=Number(process.env.NATIONAL_LIFE_DAYS??0);
 const proof=process.env.NATIONAL_PERIOD_PROOF&&JSON.parse(readFileSync(process.env.NATIONAL_PERIOD_PROOF,'utf8'));
 if(proof)assert.ok(proof.day%30===0&&proof.day>0&&proof.day<=days);
 const ref=process.env.NATIONAL_LIFE_REFERENCE;
 const reference=ref&&readFileSync(ref,'utf8').trim().split('\n').map(x=>JSON.parse(x));
 for(let day=1;day<=days;day++){
  for(let group=0;group<37;group++){
   const batch=rows.slice(group*8,group*8+8);
   for(const r of batch){
    const v=await call('advance/'+day+'/'+r.district,r.district);
    assert.equal(v.report.population,r.population);
    assert.equal(v.report.employed,r.employed);
    assert.equal(v.audit.verifiedBefore,true);
    assert.equal(v.audit.verifiedReturnOrder,true);
    assert.equal(v.replayed,day===1&&r.district===first);
   }
   const seal=await call('seal/'+day+'/'+group);
   assert.equal(seal.districts,8);
   assert.equal(seal.people,batch.reduce((x,y)=>x+y.population,0));
   if(group%8===7)console.log('day',day,'verified',8*(group+1),'districts');
  }
  const closed=await call('close/'+day),replay=await call('close/'+day);
  assert.equal(replay.hash,closed.hash);
  assert.equal(replay.replayed,true);
  const result=await call('summary/'+day);
  assert.deepEqual(result.totals,closed.totals);
  const q=result.totals;
  assert.equal(q.population,25000000);assert.equal(q.households,13227834);
  assert.equal(q.commuteLegs,q.worked*2);
  if(reference){
   const x=reference.find(v=>v.day===day);
   assert.ok(x,'missing national reference for day '+day);
   assert.equal(x.policy,manifest.policy);
   for(const [key,value] of Object.entries(q))assert.equal(value,x[key],key);
   assert.equal(result.audit.counts.longHungry,x.longHungry);
  }
  if(day<30)assert.equal(result.lastMonth,null);
  if(proof&&day===proof.day){
   const month=result.lastMonth;
   assert.equal(month.day,day);
   assert.deepEqual(month,closed.lastMonth);
   assert.deepEqual(month,replay.lastMonth);
   for(const key of ['people','households','zeroIncomePeople','periodIncome'])assert.equal(month[key],proof.national[key],key);
   for(const key of ['mean','median','gini','s80s20','poverty'])assert.ok(Math.abs(month[key]-proof.national[key])<1e-8,key);
   t.diagnostic(JSON.stringify({replayedMonth:month}));
  }
  const h=await call('inspect/'+day+'/25000000',last);
  assert.equal(h.places,rows.at(-1).settlements);
  assert.equal(h.household.members.length,4);
  t.diagnostic(JSON.stringify({day,hash:result.hash,employed:q.employedNow,worked:q.worked,retailSupport:q.retailSupport,paid:q.earned,spent:q.spent,hungry:q.hungry}));
 }
});

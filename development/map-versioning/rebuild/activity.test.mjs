import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createActivitySource} from './activity-source.mjs';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {createRebuildActivity} from '../../../site/city2d-rebuild-activity.js';
import {mapFormat,routeMetres} from '../../../site/city2d-map-contract.js';
import {createMapUpdates} from '../../../site/city2d-map-updates.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {schools} from '../../../site/city2d-schools.js';
import {connections} from '../../../site/city2d-hubs.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {resolveGeneratedPopulation} from '../../society/world63-pop-generated-index.mjs';
import {formalPopDurableAuthority as auth,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,
  formalPopEventProofDescriptor,materializeFormalPopMember,appendFormalPopEvent} from '../../society/world63-pop-formal-durable.mjs';
import {formalPopulationActivityAuthority,modelDailyActivity} from '../../society/world63-pop-national-daily-activity.mjs';

const pin={...mapFormat,revision:'local-map-1',manifestDigest:'a'.repeat(64)};
const nextPin={...pin,revision:'local-map-2',manifestDigest:'b'.repeat(64)};
const district='YD-XL-XLC-YX',epochAt=1700000000000;
const q={epochId:'national-initial-world.formal.v2',epochAt,ordinal:2,
  cid:'fixture',generation:1,worldVersion:7,worldMs:epochAt+10000000};
const lot=(id,spec)=>({id,district,spec});
const apartments=housingDesign({type:'midrise',levels:6,perFloor:4,householdSize:2,grade:3});
const block=layoutBlock(streetRect(320,1000,4,4),false,
  [lot('road-404',apartments),lot('district-0-6',designService('food-retail-production'))],
  [lot(schools[0].id,designService('primary-school')),lot('front-0-10',designService('shop'))]);
const [home,work,school,shop]=block.lots;
const homeId=home.id+'#203';
const ref=lot=>({door:lot.id,district});
const addresses={home:{...ref(home),homeId},work:ref(work),school:ref(school),shop:ref(shop)};
const leg=points=>({points,distanceM:routeMetres(points),streets:['street/local/west']});
const travel={...leg([home.point,home.sidewalk,work.sidewalk]),verified:true,progress:.8};
const outside=point=>({scene:'street',point});
const indoor=(lot,floor,point,homeId=null)=>({scene:'indoor',...ref(lot),floor,point,homeId});
const crossing=(action,lot,entry)=>({action,...ref(lot),verified:true,street:lot.point,entry,floor:1});
const frame={...q,pin,verified:true,addresses,plan:{target:'work',progress:.99},
  actual:{target:'work',position:outside(work.sidewalk),walk:travel}};
const deps={
  pin:()=>pin,authorize:()=>true,readPerson:async()=>frame,
  locate:(d,id)=>block.lots.find(lot=>lot.district===d&&lot.id===id),
  route:(a,b)=>leg([a,b]),clear:(a,b)=>blockClear(block,a,b)
};
const read=(data,options={})=>createRebuildActivity({...deps,readPerson:()=>data,...options}).read(q,pin);
const observe=(position,event,options)=>read({...frame,actual:{position,crossing:event}},options);

test('approved plan, observed path and observed progress are independent and use measured metres',async()=>{
  const result=await read(frame);
  assert.ok(result.ok);
  assert.equal(result.addresses.home.homeId,homeId);
  assert.equal(result.addresses.home.floor,2);
  assert.equal(result.actual.walk.distanceM,travel.distanceM);
  assert.equal(result.actual.walk.progress,.8);
  assert.equal(result.plan.progress,.99);
  assert.equal(result.plan.route.distanceM,Math.hypot(...work.point.map((v,i)=>v-work.sidewalk[i]))/24);
  assert.equal(result.actual.visits.work.atDoor,false);
  assert.equal(result.actual.crossing,null);
  assert.equal(result.rightsAuthority,false);
  const empty=await read({...frame,actual:null});
  assert.equal(empty.actual.position,null);
  assert.equal(empty.actual.walk,null);
  assert.equal(empty.actual.visits.work.atDoor,null);
  assert.equal(empty.plan.route,null);
  const replan=await read({...frame,plan:{target:'school',progress:1}});
  assert.equal(replan.actual.target,'work');
  assert.equal(replan.actual.visits.school.inside,false);
});

test('retail zoning cannot send the shopping planner to a lodging, even when it is a valid workplace',async()=>{
  const venue=layoutBlock(streetRect(480,1000,4,4),false,
    [lot('road-1001',designService('lodging'))],[]).lots[0];
  const result=await read({...frame,addresses:{shop:ref(venue),work:ref(venue)},plan:{target:'shop'}},
    {locate:(d,id)=>d===district&&id===venue.id?venue:null});
  assert.ok(result.ok);
  assert.equal(result.addresses.work.door,venue.id);
  assert.equal(result.addresses.shop,null);
  assert.equal(result.plan.route,null);
  assert.equal(result.actual.visits.shop.atDoor,null);
});

test('no straight fallback, mixed endpoints, stale legs or passage through buildings',async()=>{
  for(const route of [()=>null,()=>leg([work.point,work.sidewalk]),
    (a,b)=>({...leg([a,b]),distanceM:0}), (a,b)=>leg([a,work.threshold,b])]) {
    const result=await read(frame,{route});
    assert.equal(result.plan.route,null);
    assert.equal(result.actual.walk.progress,.8);
  }
  for(const walk of [{...travel,verified:false},{...travel,distanceM:1},{...travel,mode:'drive'},
    ...[[],['bogus'],['street/a/a'],['street/z/a'],['street/%/west']].map(streets=>({...travel,streets})),
    {...travel,...leg([home.point,work.point])},{...travel,...leg([home.point,home.threshold,work.sidewalk])}]) {
    const result=await read({...frame,actual:{...frame.actual,walk}});
    assert.equal(result.actual.walk,null);
    assert.ok(result.plan.route);
  }
  const denied=await read(frame,{clear:(_a,_b,_pin,c)=>c.purpose==='position'});
  assert.equal(denied.plan.route,null);
  assert.equal(denied.actual.walk,null);
});

test('physical door arrival, authenticated entry, still inside and authenticated exit are distinct',async()=>{
  const entry=serviceFloor(work.spec,1).entry,inside=indoor(work,1,entry);
  const enter=crossing('enter',work,entry),exit=crossing('exit',work,entry);
  const door=await observe(outside(work.point));
  assert.deepEqual(door.actual.visits.work,{atDoor:true,inside:false,atAddress:false});
  assert.equal(door.actual.crossing,null);
  const a=await observe(inside,enter);
  assert.deepEqual(a.actual.visits.work,{atDoor:false,inside:true,atAddress:true});
  assert.equal(a.actual.crossing.action,'enter');
  assert.equal((await observe(inside)).actual.crossing,null);
  assert.equal((await observe(outside(work.point),exit)).actual.crossing.action,'exit');
  for(const bad of [{...enter,floor:2},{...enter,entry:[10,10]},{...enter,street:shop.point},
    {...enter,verified:false},exit])assert.equal((await observe(inside,bad)).actual.crossing,null);
  const barricade={clear:(a,b,_pin,{purpose})=>purpose!=='crossing'||a.every((n,i)=>n===b[i])};
  assert.equal((await observe(inside,enter,barricade)).actual.crossing,null);
  assert.equal((await observe(outside(work.point),exit,barricade)).actual.crossing,null);
  const options={authorize:({action})=>action==='read'};
  const denied=await observe(inside,enter,options);
  assert.equal(denied.actual.position,null);
  assert.equal(denied.actual.crossing,null);
  assert.equal((await observe(outside(work.point),exit,options)).actual.crossing,null);
});

test('lobby is separate from the assigned unit, with no inferred residence or movement through walls',async()=>{
  const hall=await observe(indoor(home,1,housingFloor(home.spec,1).entry));
  assert.equal(hall.actual.visits.home.inside,true);
  assert.equal(hall.actual.visits.home.atAddress,false);
  const flat=housingFloor(home.spec,2).units[2].entry;
  const threshold=[flat[0]+24,flat[1]];
  assert.equal((await observe(indoor(home,2,threshold))).actual.position,null);
  assert.equal((await observe(indoor(home,2,housingFloor(home.spec,2).core,homeId))).actual.position,null);
  assert.equal((await observe(indoor(home,2,flat,homeId))).actual.visits.home.atAddress,true);
  for(const claim of [null,home.id+'#204'])assert.equal((await observe(indoor(home,2,flat,claim))).actual.position,null);
  assert.equal((await observe(indoor(home,2,[1,1]))).actual.position,null);
  const invalid=await read({...frame,addresses:{
    home:{...ref(home),homeId:home.id+'#701'},work:ref(home),school:ref(shop),shop:ref(school)}});
  assert.deepEqual(invalid.addresses,{home:null,work:null,school:null,shop:null});
});

test('only the same principal, world, generation and pin may be returned, including async revocation',async()=>{
  for(const patch of [{verified:false},{cid:'different'},{generation:2},{worldVersion:8},
    {ordinal:3},{epochAt:epochAt+1},{uid:'other'},{worldMs:q.worldMs+1},{pin:nextPin}])
    assert.equal((await read({...frame,...patch})).ok,false);
  const a=await read(frame,{authorize:()=>1,readPerson:()=>assert.fail('must not read')});
  assert.equal(a.ok,false);assert.equal(a.addresses,undefined);
  let active=true;
  const revoked=await read(frame,{authorize:()=>active,route:(a,b)=>{active=false;return leg([a,b])}});
  assert.equal(revoked.ok,false);assert.equal(revoked.actual,undefined);
  const updates=createMapUpdates(pin);
  const changes=[{kind:'door',id:work.id,layer:'buildings',before:{district,plots:[],streets:[],bounds:work.rect}}];
  await assert.rejects(read(frame,{pin:updates.pin,route:async (a,b)=>{
    updates.apply(nextPin,changes,pin);
    return leg([a,b]);
  }}),/stale map revision/);
});

// The original owner tables and event protocol run only in isolated memory.
// Seed one real admission and three formal events, then make the database
// read-only for every activity query.
async function population(t,prepare=()=>{}) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY);'+
    'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);'+
    'CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);'+
    'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));');
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',q.epochId,'initial-national-world',0,2,epochAt);
  db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(q.worldVersion,JSON.stringify({format:2,now:q.worldMs}));
  const schema=new URL('../../society/world63-pop-formal-durable-candidate.sql',import.meta.url);
  db.exec(readFileSync(schema,'utf8'));
  db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)')
    .run(q.epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
  const XILE_DB={prepare(sql){return {bind(...params){return {
    first:async()=>db.prepare(sql).get(...params)??null,
    all:async()=>({results:db.prepare(sql).all(...params)}),
    run:async()=>({success:true,meta:db.prepare(sql).run(...params)})
  }}}}};
  const proof=p=>db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,'+
    'generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,
      p.worldVersion,p.payloadHash,p.authorityDomain);
  const query={...q,cid:await generatedFormalCidProposal(q)};
  const {populationReference}=resolveGeneratedPopulation(q.ordinal,q);
  const admission={...query,populationReference,sourceKind:'generated-npc',sourceKey:populationReference,
    sourceRevision:0,requestId:'admit',proofId:'admit-proof'};
  proof(await formalPopAdmissionProofDescriptor(admission,auth));
  assert.equal((await materializeFormalPopMember(XILE_DB,admission,auth)).ok,true);
  let overlayRevision=1;
  for(const [type,data] of [
    ['residence',{district,homeId}],
    ['appointment',{assignmentId:'role-1',employerId:'bakery',sector:6,roleKey:'base:0'}],
    ['attendance',{assignmentId:'role-1',siteId:work.id,duty:'on-duty'}]
  ]) {
    const event={...query,populationReference,type,data,expectedRevision:overlayRevision,
      requestId:'test-'+type,proofId:'proof-'+type,worldMs:epochAt+overlayRevision};
    proof(await formalPopEventProofDescriptor(event,auth));
    assert.equal((await appendFormalPopEvent(XILE_DB,event,auth)).ok,true);
    overlayRevision++;
  }
  prepare(db);
  db.exec('PRAGMA query_only=ON');
  return {env:{XILE_DB},query,overlayRevision};
}

test('read original residence, work and attendance receipts, named school and shopping proposal without writes',async t=>{
  const {query,env,overlayRevision}=await population(t);
  const {worldVersion,worldMs}=query;
  const store={doorId:shop.id,district,worldVersion,city:0,open:true,
    route:{reachable:true,originId:home.id,doorId:shop.id,worldVersion,metres:130,arrivalMs:worldMs+120000},
    hours:{opensAt:worldMs,closesAt:worldMs+3600000},
    quotes:[{sku:'bread',price:5,stock:1,category:'food',quantityLimit:1}]};
  const stamp={...query,pin,verified:true};
  const owner={...stamp,overlayRevision,plan:frame.plan,
    residence:{...ref(home),homeId:home.id+'#101',verified:true},
    worksite:{...ref(work),verified:true,assignmentId:'role-1',employerId:'bakery'},
    enrollment:{...ref(school),verified:true,schoolIndex:0,status:'enrolled'},
    shopping:{verified:true,worldVersion,worldMs,city:0,originId:home.id,budget:1000,
      needs:[{sku:'bread',category:'food',quantity:1,essential:true}],stores:[store]}};
  const readPerson=createActivitySource({env,readClock:()=>null,readOwner:()=>owner});
  const engine=createRebuildActivity({...deps,readPerson});
  const sample=()=>engine.read({...query,addresses:{},actual:{position:outside(shop.point)}},pin);
  const result=await sample();
  assert.ok(result.ok);
  assert.equal(result.addresses.home.homeId,homeId);
  assert.equal(result.addresses.work.door,work.id);
  assert.equal(result.addresses.school.door,school.id);
  assert.equal(result.addresses.shop.door,shop.id);
  assert.equal(result.actual.commute.attendance.stage,'attendance-on-duty');
  assert.equal(result.actual.position,null);
  assert.equal(result.plan.route,null);
  assert.doesNotMatch(JSON.stringify(result),/bread|budget|bakery|npc-cid-|role-1|proof-/);
  owner.motion={...stamp,...frame.actual};
  assert.equal((await sample()).actual.walk.progress,.8);
  owner.motion.generation=3;
  store.open=false;
  owner.enrollment.status='waitlisted';
  owner.worksite.assignmentId='old-assignment';
  const changed=await sample();
  assert.equal(changed.actual.position,null);
  assert.equal(changed.addresses.shop,null);
  assert.equal(changed.addresses.school,null);
  assert.equal(changed.addresses.work,null);
  owner.overlayRevision--;
  assert.equal((await sample()).ok,false);
});

test('a committed national daily schedule cannot create a home, workplace, trip, or physical presence',async()=>{
  const owner={...q,pin,verified:true,compactRequest:{...q},motion:frame.actual,plan:frame.plan};
  const model=modelDailyActivity(q.ordinal,true,epochAt,q.worldMs);
  const scheduler={readIndividualActivity:async(_env,request,authority)=>{
    assert.equal(authority,formalPopulationActivityAuthority);
    return {...request,...model,ok:true,contract:'formal-population-committed-daily-activity-v1',
      committedThroughWorldMs:q.worldMs};
  }};
  const readPerson=createActivitySource({env:{XILE_DB:{prepare:()=>assert.fail()}},
    readClock:()=>null,readOwner:()=>owner,scheduler});
  const result=await createRebuildActivity({...deps,readPerson}).read(q,pin);
  assert.equal(result.plan.intent,model.activity);
  assert.equal(result.plan.target,null);
  assert.equal(result.plan.route,null);
  assert.equal(result.actual.position,null);
  assert.equal(result.actual.commute,null);
  assert.ok(Object.values(result.addresses).every(p=>p===null));
});

test('original player boarding, arrival and shift receipts never become a guessed position or door entry',async t=>{
  const line=connections.find(l=>l.mode==='高铁');
  const digest=values=>createHash('sha256').update(JSON.stringify(values)).digest('hex');
  const {ordinal,...person}=q;
  const subjects=['rail','arrived','worker'].map(uid=>({...person,uid,cid:'fixture-player-'+uid}));
  const trip={id:'fixture-board',departMotion:1000,arriveMotion:1000+line.seconds*1000,
    motionProtocol:railMotionProtocol,departedAt:epochAt+1,line:line.name,from:line.path[0],to:line.path[1]};
  const {env}=await population(t,db=>{
    const entity=(kind,id,row)=>db.prepare('INSERT INTO society_entities VALUES(?,?,7,?)').run(kind,id,JSON.stringify(row));
    for(const {uid,cid,generation,epochId} of subjects) {
      const row={cid,generation};
      const receipt=(version,ms,request,cmd)=>db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
        .run(uid,request,JSON.stringify({request,...cmd}),0,version,ms);
      db.prepare('INSERT INTO users VALUES(?)').run(uid);
      if(uid==='worker'){
        const firm=6,role=0,request='fixture-start',worldMs=epochAt+30;
        const scope=digest(['formal-career-presence-v2',uid,cid,generation,epochId,epochAt,firm,role]);
        const start={schema:'formal-career-start-v1',request,firm,role,scope,worksite:work.id,
          observedRealMs:1,observedWorldMs:epochAt+20,worldMs};
        entity('firms',String(firm),{open:true,staff:[uid]});
        Object.assign(row,{firm,role,work:{offSite:true,_careerStart:start}});
        receipt(5,worldMs,request,{type:'start'});
      } else {
        const worldScope=digest(['xile-world63-visual-return:v1',epochId,epochAt,uid,generation]);
        const journey={...trip,cid,generation,worldScope};
        receipt(3,trip.departedAt,trip.id,{type:'railLife',op:'board',line:trip.line,from:trip.from,to:trip.to});
        if(uid==='rail')row.railJourney=journey;
        else {
          const arrivedAt=epochAt+600000;
          row.railHistory=[{...journey,arrivedAt,confirmedMotion:trip.arriveMotion}];
          receipt(4,arrivedAt,'fixture-arrive',{type:'railLife',op:'arrive',line:trip.line,journey:trip.id});
        }
      }
      entity('people',uid,row);
    }
  });
  const clock={motionMs:trip.departMotion+1,worldMs:q.worldMs,paused:false,protocol:railMotionProtocol};
  const readPerson=createActivitySource({env,readClock:()=>clock,readOwner:query=>({
    ...query,pin,verified:true,worksite:{verified:true,firm:6,...ref(work)},plan:frame.plan,
    motion:query.uid==='rail'?{...query,pin,verified:true,...frame.actual}:null
  })});
  const engine=createRebuildActivity({...deps,readPerson});
  const ongoing=await engine.read(subjects[0],pin);
  assert.equal(ongoing.actual.commute.rail.stage,'in-transit');
  assert.equal(ongoing.actual.position,null);
  assert.equal(ongoing.plan.route,null);
  clock.motionMs=trip.arriveMotion;
  const pending=await engine.read(subjects[0],pin);
  assert.equal(pending.actual.commute.rail.stage,'awaiting-actual-arrival-confirmation');
  assert.equal(pending.actual.commute.arrival,null);
  const arrived=await engine.read(subjects[1],pin);
  assert.equal(arrived.actual.commute.arrival.stage,'station-arrival-confirmed');
  assert.equal(arrived.actual.commute.arrival.station,trip.to);
  assert.equal(arrived.actual.crossing,null);
  const shift=await engine.read(subjects[2],pin);
  assert.equal(shift.addresses.work.door,work.id);
  assert.equal(shift.actual.commute.workplace.stage,'work-started-currently-offsite');
  assert.equal(shift.actual.visits.work.inside,null);
  assert.equal((await engine.read({...subjects[2],generation:2},pin)).ok,false);
});

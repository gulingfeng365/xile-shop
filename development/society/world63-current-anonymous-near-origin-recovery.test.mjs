import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {streetGeometry} from '../map-versioning/rebuild/population/geometry.mjs';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority,readAnonymousStreetOrdinalCandidates,ANON_STREET_PIN,ANON_STREET_CAPS as caps} from './world63-current-anonymous-street-reader.mjs';

const FIXTURE=process.env.XILE_ANON_STREET_ORIGIN_FULL_FIXTURE, MAP=process.env.REBUILD_DISTRICT,PIN=process.env.REBUILD_PIN;
const district='YD-XL-XLC-YX',epochId='national-initial-world.formal.v2',epochAt=1802479753842,worldVersion=6644;
const seal=1805046630409,at=1805046790409,actual='anon-model-303c4b2e313e43b5b390648eb1835fdc4bbce2a9cfc7ecf5acfdd09e57ece27c';
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=(pin,worldMs)=>({district,epochId,epochAt,worldVersion,worldMs,topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)});
function fixture(){
 const b=readFileSync(MAP),pin=JSON.parse(readFileSync(PIN));
 assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
 assert.equal(sha(b),'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7');
 const map=openDistrict(JSON.parse(b)),index=JSON.parse(readFileSync(join(FIXTURE,'index.json'))),objects=new Map();
 for(const [k,v] of Object.entries(index)){const body=readFileSync(join(FIXTURE,k+'.bin'));assert.equal(sha(body),v.sha);assert.equal(body.length,v.len);objects.set(v.key,body)}
 const h=JSON.parse(readFileSync(join(FIXTURE,'head.bin'))),districtSeal=JSON.parse(readFileSync(join(FIXTURE,'district-seal.bin')));
 assert.equal(h.sequence,1);assert.equal(h.target,seal);
 for(const lane of [14,15]){
  assert.equal(index['frame'+lane].sha,districtSeal.lanes[lane][3]);
  assert.equal(index['descriptor'+lane].sha,JSON.parse(readFileSync(join(FIXTURE,'descriptor-head'+lane+'.bin'))).sha);
 }
 const places=JSON.parse(readFileSync(join(FIXTURE,'district-source.bin'))).d.places;
 function store(){
  const reads=[],archive={async get(key){const x=objects.get(key);reads.push([key,x?.length??0]);return x?{size:x.length,arrayBuffer:async()=>x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength)}:null}};
  return {archive,reads};
 }
 async function geometryRead(pos,worldMs,near=false,mode='live-v1'){
  const {archive,reads}=store(),reader=createCurrentAnonymousStreetReader({archive,input:archive,enabled:()=>true,enableVerifiedRouteSegments:true,includeVerifiedShopReturn:mode==='live-v1',prefetchVerifiedShopReturn:mode==='live-v1'});
  const geometry=streetGeometry(map,pos,null,{nearOriginRecovery:near}),observer={room:'street',district,city:0,position:pos,surface:'street'};
  const start=performance.now(),r=await reader.read({scope:scope(pin,worldMs),mode,observer,geometry},anonymousCurrentStreetAuthority);
  return {r,reads,ms:performance.now()-start,geometry,ordinals:readAnonymousStreetOrdinalCandidates(r,anonymousCurrentStreetAuthority)};
 }
 async function owner(pos,worldMs,{mode='live-v1',veto=null,latest=a=>a,read=readStreetProjection}={}){
  const {archive,reads}=store(),checks=[],subject={cid:'isolated-test',generation:1,epochId,epochAt},ownerScope='local-test';
  const actor={verified:true,scope:ownerScope,version:1,worldVersion,subject,mobility:{},releaseDigest:'isolated-fixture',clock:{worldMs,paused:false,rate:50},record:{scope:ownerScope,subject,pin,ground:{pose:{pin,scene:'street',district,point:pos}}}};
  const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive,WORLD63_NATIONAL_LIFE_INPUTS:archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members WHERE epoch_id=\? AND epoch_at=\? AND ordinal IN /);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:args.slice(2).filter(n=>n===veto).map(ordinal=>({ordinal}))})}}}}}};
  const view={pin,districtAt:()=>district,district:async()=>map,locate:async id=>map.locate(id)};
  const start=performance.now(),r=await read({env,context:{ownerScope},body:{mode},owner:actor,view,recheck:async()=>latest(actor)});
  return {r,reads,checks,ms:performance.now()-start};
 }
 return {map,pin,places,geometryRead,owner};
}
const enabled=!!(FIXTURE&&MAP&&PIN),measure=x=>({gets:x.reads.length,bytes:x.reads.reduce((n,r)=>n+r[1],0),lanes:x.r.lanesRead,routes:x.r.routeAttempts,checked:x.r.checked,plans:x.r.plans.length,ms:x.ms});
const onlyModel=p=>p.formalPresence===false&&p.formalAssignment===false&&p.formalResidence===false&&p.formalPurchase===false&&!p.interactable&&!p.solid&&p.cid===undefined&&p.ordinal===undefined&&p.registeredCid===undefined;
function capsCheck(q){assert.ok(q.available);assert.ok(q.lanesRead<=caps.lanes&&q.routeAttempts<=caps.routeAttempts&&q.plans.length<=caps.plans&&q.checked<=caps.visibleTiles*caps.probesPerTile);assert.equal(q.formalWrites,0);assert.equal(q.actualPositions,null);assert.equal(q.actualAttendance,null);assert.ok(q.plans.every(onlyModel))}
async function witness(f){
 const old=await f.geometryRead([7886988,8451018.5],at),plan=old.r.plans.find(p=>p.modelId===actual);
 assert.ok(plan&&plan.direction==='outbound'&&plan.intent==='shopping');const q=sampleAnonymousCurrentStreetPlan(plan,old.r,at);assert.ok(q);
 const viewer=[q.x,q.y-600],origin=f.map.blockSlot(f.map.at(...plan.pathPoints[0]));
 assert.equal(origin.index,7293);return {old,plan,q,viewer,origin};
}
test('original sealed resident is genuinely observable by a new authenticated street viewport but lost by nearest-home-only origin selection; bounded recovery reuses exact sealed plan and preserves every old visible model', {skip:!enabled,timeout:60000},async()=>{
 const f=fixture(),w=await witness(f),a=await f.geometryRead(w.viewer,at),b=await f.owner(w.viewer,at);
 capsCheck(a.r);capsCheck(b.r);
 const oldOrigins=a.geometry.origins(f.places),newOrigins=streetGeometry(f.map,w.viewer,null,{nearOriginRecovery:true}).origins(f.places);
 assert.ok(!oldOrigins.some(o=>o.index===w.origin.index));assert.deepEqual(newOrigins.slice(0,oldOrigins.length),oldOrigins);
 assert.ok(newOrigins.length<=caps.visibleTiles&&newOrigins.some(o=>o.index===w.origin.index&&o.recoveryCandidate));
 assert.ok(a.geometry.sampleLegal([w.q.x,w.q.y]));assert.ok(!a.r.plans.some(p=>p.modelId===actual));
 assert.deepEqual(b.r.plans.slice(0,a.r.plans.length),a.r.plans);
 const restored=b.r.plans.find(p=>p.modelId===actual);
 assert.deepEqual(restored,w.plan,'same actual sealed origin/path/window/ID, not a nearby replacement person');
 assert.deepEqual(sampleAnonymousCurrentStreetPlan(restored,b.r,at),w.q);
 assert.deepEqual(b.reads,a.reads,'all original R2 reads, exact keys and bytes unchanged');assert.equal(a.r.lanesRead,b.r.lanesRead);
 assert.ok(b.checks.length===1&&b.checks[0].length-2===b.r.plans.length);
 console.log(JSON.stringify({sameOriginalModel:true,sourceOrigin:w.origin.index,observerDistance:600,old:measure(a),candidate:measure(b),firstPersonModelSource:'not formal',formalWrites:0}));
});
test('the original D1 materialization veto, exact owner recheck, expiry and original viewer radius still fail closed', {skip:!enabled,timeout:60000},async()=>{
 const f=fixture(),w=await witness(f),b=await f.owner(w.viewer,at),ordinals=b.checks[0].slice(2);
 const sourceOrdinal=ordinals.find(n=>'anon-model-'+sha(Buffer.from(ANON_STREET_PIN.manifestHash+':'+epochId+':'+epochAt+':'+n))===actual);
 assert.ok(Number.isSafeInteger(sourceOrdinal));
 const removed=await f.owner(w.viewer,at,{veto:sourceOrdinal});assert.ok(removed.r.ok&&removed.r.available);
 assert.deepEqual(removed.r.plans,b.r.plans.filter(p=>p.modelId!==actual));
 const changed=await f.owner(w.viewer,at,{latest:a=>({...a,scope:'other-role'})});assert.equal(changed.r.ok,false);
 const moved=await f.owner(w.viewer,at,{latest:a=>({...a,record:{...a.record,ground:{pose:{...a.record.ground.pose,point:[w.viewer[0]+421,w.viewer[1]]}}}})});assert.equal(moved.r.ok,false);
 const stale=await f.owner(w.viewer,seal+300001);assert.equal(stale.r.available,false);assert.equal(stale.r.reason,'sealed-model-stale');assert.equal(stale.checks.length,0);
 const far=streetGeometry(f.map,[w.q.x,w.q.y-1501],null,{nearOriginRecovery:true});
 assert.equal(far.sampleLegal([w.q.x,w.q.y]),false,'near-source halo never expands authorized visual radius');
 assert.equal(sampleAnonymousCurrentStreetPlan(w.plan,b.r,w.plan.endWorldMs),null,'original travel interval still ends exclusively');
 assert.ok(!JSON.stringify(removed.r).includes('"ordinal":'));assert.ok(!JSON.stringify(removed.r).includes('"registeredCid":'));
});
test('normal close observer stays byte-equivalent in returned plans, history does not widen, and even the extra candidates cannot fetch another lane or descriptor', {skip:!enabled,timeout:60000},async()=>{
 const f=fixture(),w=await witness(f);
 for(const pos of [[7886988,8451018.5],[w.q.x,w.q.y-300],w.viewer]){
  const a=await f.geometryRead(pos,at),b=await f.owner(pos,at);capsCheck(a.r);capsCheck(b.r);
  assert.deepEqual(b.reads,a.reads);assert.deepEqual(b.r.plans.slice(0,a.r.plans.length),a.r.plans);
  const oldHistorical=await f.geometryRead(pos,at,false,'historical-v1'),historical=await f.owner(pos,at,{mode:'historical-v1'});
  capsCheck(oldHistorical.r);capsCheck(historical.r);assert.deepEqual(historical.r.plans,oldHistorical.r.plans);assert.deepEqual(historical.reads,oldHistorical.reads);
 }
 assert.equal(caps.visibleTiles,6);assert.equal(caps.lanes,3);assert.equal(caps.routeAttempts,8);assert.equal(caps.probesPerTile,256);assert.equal(caps.plans,8);assert.equal(caps.radius,1500);
 // When all existing slots are filled, recovery has no work or effect.
 let full=null;
 for(const dx of [-840,0,840,1680])for(const dy of [-840,0,840,1680]){
  const pos=[w.viewer[0]+dx,w.viewer[1]+dy],o=streetGeometry(f.map,pos).origins(f.places);if(o.length===6){full={pos,o};break}
 }
 if(full)assert.deepEqual(streetGeometry(f.map,full.pos,null,{nearOriginRecovery:true}).origins(f.places),full.o);
 console.log(JSON.stringify({originalBoundedOriginSlots:6,maxAdditionalCandidates:2,originalLaneLimit:3,originalRouteLimit:8,maxProbes:1536,exactNoAdditionalArchiveObjects:true,fullOriginalSlotsTested:!!full}));
});

const PACKED=process.env.XILE_ANON_STREET_ORIGIN_PACKED_DIR;
test('exact current R1105 packed runtime four-anchor candidate retains the five previously deployed movement edits and the real anonymous owner-read behavior',{skip:!(enabled&&PACKED),timeout:60000},async()=>{
 const before=readFileSync(join(PACKED,'r1105-before.mjs')),after=readFileSync(join(PACKED,'r1105-after.mjs'));
 assert.equal(sha(before),'d9dc4213ee19103456cd729edecaefd3b34dc381dc9bdc3188f15f844e189053');
 assert.equal(sha(after),'1028f0f6f7a515a8055c6f57bbb50207efe8fd1a733db462fa1f0b4839cd820b');
 const testAlias='\nexport {DY as readStreetProjection};\n';
 const prior=join(PACKED,'r1105-before-test.mjs'),candidate=join(PACKED,'r1105-after-test.mjs');
 assert.equal(readFileSync(prior,'utf8'),before.toString('utf8')+testAlias);assert.equal(readFileSync(candidate,'utf8'),after.toString('utf8')+testAlias);
 const old=(await import(pathToFileURL(prior))).readStreetProjection,newer=(await import(pathToFileURL(candidate))).readStreetProjection;
 const f=fixture(),w=await witness(f);
 for(const pos of [w.viewer,[7886988,8451018.5],[w.q.x,w.q.y-300]]){
  const a=await f.owner(pos,at,{read:old}),b=await f.owner(pos,at,{read:newer});capsCheck(a.r);capsCheck(b.r);
  assert.deepEqual(a.reads,b.reads);assert.deepEqual(b.r.plans.slice(0,a.r.plans.length),a.r.plans);
  if(pos===w.viewer){assert.equal(a.r.plans.length,3);assert.equal(b.r.plans.length,4);assert.deepEqual(b.r.plans.find(p=>p.modelId===actual),w.plan)}
  else assert.deepEqual(a.r.plans,b.r.plans);
 }
 const b=await f.owner(w.viewer,at,{read:newer}),ordinal=b.checks[0].slice(2).find(n=>'anon-model-'+sha(Buffer.from(ANON_STREET_PIN.manifestHash+':'+epochId+':'+epochAt+':'+n))===actual);
 assert.ok(Number.isSafeInteger(ordinal));assert.deepEqual((await f.owner(w.viewer,at,{read:newer,veto:ordinal})).r.plans,b.r.plans.filter(p=>p.modelId!==actual));
 assert.equal((await f.owner(w.viewer,at,{read:newer,latest:a=>({...a,scope:'other'})})).r.ok,false);
 assert.equal((await f.owner(w.viewer,seal+300001,{read:newer})).r.available,false);
 const historical=await f.owner(w.viewer,at,{read:old,mode:'historical-v1'}),still=await f.owner(w.viewer,at,{read:newer,mode:'historical-v1'});
 assert.deepEqual(still.r.plans,historical.r.plans);assert.deepEqual(still.reads,historical.reads);
});

// Read-only Native verification; actual original seat fixture and exact R895
// assets. No account, network, production binding, migration, or Worker mount.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {composeLine2OriginalSources} from './compose.mjs';
import {createDormantLine2Adapter,line2DiagnosticAuthority} from './adapter.mjs';
process.env.CITY_NATIONAL='1';
const root=process.env.R895_OWNER_ROOT??fileURLToPath(new URL('../../../',import.meta.url));
const hroot=process.env.R895_HANDOFF_ROOT, sroot=process.env.R895_SOURCE_ROOT, rroot=process.env.R895_REGIONAL_ROOT;
const read=(r,p)=>fs.readFileSync(path.join(r,p),'utf8');
const p='development/society/', rp='development/realtime/src/';
const raw={
 handoff:read(hroot,p+'world63-formal-bus-handoff-v1.mjs'),
 originalSource:read(sroot,p+'world63-original-bus-source-v1.mjs'),
 reviewedScene:read(sroot,p+'world63-reviewed-bus-scene-adapter.mjs'),
 fleet:read(hroot,p+'world63-bus-fleet.mjs'),
 surface:read(root,p+'world63-bus-surface.mjs')
};
const handoffSql=read(hroot,p+'fixtures/r864-formal-bus-handoff-candidate.sql');
const generatedPath='development/release-envelopes/xlrt-generated-transit-seat-boundary/generated-transit-overlay.mjs',generated=read(process.env.R895_GENERATED_ROOT,generatedPath);
const pins=JSON.parse(read(sroot,'tools/fixtures/r866-bus-source-proof.json')).originalRegionalSourcePins;
const regional=Object.fromEntries(Object.keys(pins).map(k=>[k,read(rroot,k)]));
const manifest=JSON.parse(fs.readFileSync(new URL('./asset-manifest.json',import.meta.url),'utf8')).assets;
const sha=s=>createHash('sha256').update(s).digest('hex');
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
for(const [k,h] of Object.entries(pins))assert.equal(sha(regional[k]),h,k);
assert.equal(blob(handoffSql),'35d816445332756c7ad3a5da1ba6cf742c1fc8de');
assert.equal(blob(generated),'865dd6212c80597c38b6d91aaab97c0d0ecfff49');
const bundle=composeLine2OriginalSources(raw);
assert.equal(bundle.line,2);assert.equal(bundle.mayMount,false);assert.equal(bundle.reviewedScene,raw.reviewedScene);
assert.throws(()=>composeLine2OriginalSources({...raw,source:'changed',fleet:raw.fleet+'\n'}),/upstream pin mismatch/);
assert.match(bundle.handoff,/numbers=\[2\]/);assert.match(bundle.handoff,/prepareVerifiedRelease:prepareRelease/);
assert.match(bundle.fleet,/seatId:held\.seat_id/);assert.match(bundle.fleet,/canonical-arrival-intent-required/);
assert.equal(bundle.surface,raw.surface);
const sources=new Map(Object.entries({
 ...regional,[generatedPath]:generated,
 [p+'world63-formal-bus-handoff-v1.mjs']:bundle.handoff,
 [p+'world63-original-bus-source-v1.mjs']:bundle.originalSource,
 [p+'world63-reviewed-bus-scene-adapter.mjs']:bundle.reviewedScene,
 [p+'world63-bus-fleet.mjs']:bundle.fleet,
 [p+'world63-bus-surface.mjs']:bundle.surface
}));
const site=path.join(root,'site'),prefix=pathToFileURL(site+'/').href,rootURL=pathToFileURL(root+'/').href;
const roots=(process.env.R895_ASSET_ROOTS??site).split(':').filter(Boolean);
let embedded=null;
if(process.env.R895_WORKER_MAIN){
 const bytes=fs.readFileSync(process.env.R895_WORKER_MAIN,'utf8');
 assert.equal(sha(bytes),'ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b');
 embedded=new Map([...bytes.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(q=>[q[1].replace(/^\//,''),q[2]]));
}
const used=new Set();
registerHooks({
 resolve(spec,ctx,next){if(spec.startsWith(rootURL)&&sources.has(decodeURIComponent(spec.slice(rootURL.length))))return{url:spec,shortCircuit:true};if(spec.startsWith('.')&&ctx.parentURL){const url=new URL(spec,ctx.parentURL);if(url.href.startsWith(rootURL)&&sources.has(decodeURIComponent(url.href.slice(rootURL.length))))return{url:url.href,shortCircuit:true};if(url.href.startsWith(prefix)&&manifest[url.pathname.slice(site.length+1)])return {url:url.href,shortCircuit:true}}return next(spec,ctx)},
 load(url,ctx,next){if(url.startsWith(rootURL)&&sources.has(decodeURIComponent(url.slice(rootURL.length))))return{format:'module',source:sources.get(decodeURIComponent(url.slice(rootURL.length))),shortCircuit:true};
 if(!url.startsWith(prefix))return next(url,ctx);
 const name=new URL(url).pathname.slice(site.length+1),h=manifest[name];if(!h)return next(url,ctx);
 let s=embedded?.has(name)?gunzipSync(Buffer.from(embedded.get(name),'base64')).toString('utf8'):null;
 if(!s)for(const base of roots)try{const v=fs.readFileSync(path.join(base,name),'utf8');if(sha(v)===h){s=v;break}}catch{}
 assert(s,'MISSING_EXACT '+name);assert.equal(sha(s),h,'asset '+name);used.add(name);return{format:'module',source:s,shortCircuit:true}}
});
const moduleURL=k=>new URL(k,rootURL).href;
const orig=await import(moduleURL(p+'world63-original-bus-source-v1.mjs'));
const review=await import(moduleURL(p+'world63-reviewed-bus-scene-adapter.mjs'));
const region=await import(moduleURL(rp+'regional-readiness.mjs'));
const handoff=await import(moduleURL(p+'world63-formal-bus-handoff-v1.mjs'));
const generatedGuard=await import(moduleURL(generatedPath));
const {sceneSurface}=await import(moduleURL(p+'world63-bus-surface.mjs'));
assert.equal(typeof handoff.createFormalBusHandoff,'function');
assert.equal(createDormantLine2Adapter({},Symbol()),null);
const topologyHash=sha(JSON.stringify(manifest));
// Read-only table definition from original #1524; no handoff is inserted.
// Original fixture itself supplies the actual protected seat transaction.
// This allows positive zero-seat frame read, and tests that an ordinary
// synthetic seat without formal handoff is correctly not a formal source.
const table=handoffSql.slice(handoffSql.indexOf('CREATE TABLE world63_bus_formal_handoff_v1'),handoffSql.indexOf('CREATE TABLE world63_bus_formal_arrival_v1'));
globalThis.line2IntegrationFixture=async(f,a)=>{
 f.sql.exec(table);
 const readContext=async (e,u)=>{const actor=f.actors.find(x=>x.uid===u),w=f.sql.prepare("SELECT version,json_extract(body,'$.now') processed FROM society_world WHERE singleton=1").get();return actor&&{uid:u,actorCid:actor.cid,actorGeneration:actor.generation,clockRunning:true,epochId:'national-initial-world.formal.v1',epochAt:Number(f.epoch.split(':').at(-1)),worldVersion:w.version,processedMs:w.processed,worldMs:f.clock.worldMs,topologyHash,topologyRevision:0,map:f.world,city:0}};
 const source=orig.createOriginalBusSource({readContext,readClock:async()=>f.clock},orig.originalBusSourceAuthority);
 const owner=region.createRegionalReadinessOwner({pins:[],providers:[],readMotionContext:readContext,readProcessedClock:async()=>null});
 const state=await owner.inspect(f.env,region.regionalReadinessAuthority);assert.equal(state.ready,false);assert.equal(state.missingOwners.length,6);
 const q=await readContext(f.env,a.uid),vehicle=f.line.key;
 const key=()=>({epoch:f.epoch,revision:f.clock.revision,worldVersion:q.worldVersion,motionMs:f.clock.motionMs,worldMs:f.clock.worldMs,vehicleId:vehicle});
 const rect=[7898657-320,8364445-320,7898657+320,8364445+320];let typedCalls=0;
 const scene=review.createReviewedBusSceneAdapter({env:f.env,regionalOwner:owner,regionalAuthority:region.regionalReadinessAuthority,resolveObservation:async(e,k)=>({source:'original-bus-scene-observation-v1',db:f.db,verified:true,key:k,observerUid:a.uid,rect,topologyHash,ownerGeometryDigest:'a'.repeat(64)}),projectOwnerSource:async()=>{typedCalls++;throw Error('no actual coverage')}},review.reviewedBusSceneAuthority);
 const adapter=createDormantLine2Adapter({originalSource:source,originalAuthority:orig.originalBusSourceAuthority,reviewedScene:scene,reviewedAuthority:review.reviewedBusSceneAuthority},line2DiagnosticAuthority);
 assert(adapter);
 const first=await adapter.inspect(f.env,a.uid,key(),line2DiagnosticAuthority);
 assert.equal(first.proposedOnly,true,JSON.stringify(first));assert(first.proposalCount>0);assert.equal(first.committedExactFrame,false);assert.equal(first.reviewReady,false);assert.equal(first.reviewReason,'actual-six-source-review-incomplete');assert.equal(first.mayMount,false);
 assert.equal((await adapter.inspect(f.env,a.uid,{...key(),vehicleId:'apricot-city-v2/6'},line2DiagnosticAuthority)).reason,'invalid-private-line2-scope');
 assert.equal((await adapter.inspect(f.env,a.uid,key(),Symbol())).reason,'invalid-private-line2-scope');
 assert.equal(await adapter.readSnapshot(key()),null);assert.equal(await scene.readSnapshot(key(),review.reviewedBusSceneAuthority),null);
 const lyingReview=createDormantLine2Adapter({originalSource:source,originalAuthority:orig.originalBusSourceAuthority,reviewedScene:{inspect:async()=>({sourceReady:true}),readSnapshot:async()=>{throw Error('must not call')}},reviewedAuthority:review.reviewedBusSceneAuthority},line2DiagnosticAuthority);assert.equal(await lyingReview.readSnapshot(key()),null);
 // Real original sceneSurface consumer demonstrably discards privateGrant
 // (synthetic positive shape only; never call it real coverage).
 const frame={epoch:{id:q.epochId,at:q.epochAt},expectedVersion:q.worldVersion,clock:f.clock};
 const discarded=await sceneSurface(async k=>({...k,version:1,vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},privateGrant:'synthetic-not-authoritative'}))(frame,vehicle);
 assert.equal(discarded.complete,true);assert.equal(Object.hasOwn(discarded,'privateGrant'),false);
 assert.equal(await sceneSurface(adapter.readSnapshot)(frame,vehicle),null);
 assert.equal(typedCalls,0);assert.equal(f.sql.prepare('SELECT count(*) n FROM world63_bus_formal_handoff_v1').get().n,0);
 return {async beforeBoard(){
  const frame=await source.committed(f.env,a.uid,vehicle,orig.originalBusSourceAuthority);
  assert(frame,'original actual zero-seat frame must be recognized');assert.equal(frame.originalFormalSeatCount,0);assert.equal(frame.complete,false);assert.equal(frame.seatCoverage,false);assert.equal(frame.authorizesBoard,false);
  const d=await adapter.inspect(f.env,a.uid,key(),line2DiagnosticAuthority);assert.equal(d.committedExactFrame,true);assert.equal(d.positiveOriginalSeatCoverage,false);assert.equal(d.mayMount,false);
  assert.equal(await adapter.readSnapshot(key()),null);
 },async afterBoard(){
  assert.equal(await source.committed(f.env,a.uid,vehicle,orig.originalBusSourceAuthority),null,'ordinary seat receipt without canonical handoff cannot certify formal seat');
  assert.equal(await adapter.readSnapshot(key()),null);assert.equal(typedCalls,0);
  const seat=f.sql.prepare('SELECT seat_id FROM world63_confirmed_bus_rides WHERE uid=? AND delivered_motion_ms IS NULL').get(a.uid);assert(seat);
  const occupied=await generatedGuard.originalUserSeatConflict(f.db,f.epoch,vehicle,seat.seat_id,generatedGuard.generatedTransitOverlayAuthority);assert.deepEqual(occupied,{occupied:true,verifiedOriginalUserLease:true,generatedAuthority:false,complete:false});
  this.seat=seat.seat_id;
 },async afterRelease(){
  const released=await generatedGuard.originalUserSeatConflict(f.db,f.epoch,vehicle,this.seat,generatedGuard.generatedTransitOverlayAuthority);assert.deepEqual(released,{occupied:false,verifiedOriginalUserLease:false,generatedAuthority:false,complete:false});
  if(process.env.R895_OFFLINE_RECOVERY==='1'){const r=f.sql.prepare('SELECT lease_id,delivered_motion_ms FROM world63_confirmed_bus_rides WHERE uid=?').get(a.uid),w=f.sql.prepare('SELECT opened_motion_ms FROM world63_bus_arrival_windows WHERE lease_id=?').get(r.lease_id),landing=f.sql.prepare('SELECT token FROM world63_bus_surfaces WHERE world_epoch=? AND vehicle_id=?').get(f.epoch,'landing:'+r.lease_id);assert(w&&landing,'must consume actual historical window and current landing proof');assert(r.delivered_motion_ms-w.opened_motion_ms>=120000);}
 }};
};
const original=path.join(root,p+'world63-seat-owner-candidate.test.mjs'),base=pathToFileURL(original),fixture=fs.readFileSync(original,'utf8');
assert.equal(blob(fixture),'7bbb71cf049ee9d80ee3eb1d28d32bbd90d3ce78');
assert.equal(sha(read(root,p+'world63-bus-motion.sql')),'6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a');
let s=fixture.slice(0,fixture.indexOf('/* Ported #333'));
s=s.replace(/from (["'])(\.\.?\/[^"']+)\1/g,(_,q,spec)=>'from '+q+new URL(spec,base).href+q);
s=s.replaceAll('import.meta.url',JSON.stringify(base.href));
function replace(a,b){assert.equal(s.split(a).length,2,'fixture anchor '+a);s=s.replace(a,b)}
replace('apricotLines[5],policy=apricotTiming[5]','apricotLines[1],policy=apricotTiming[1]');
replace('numbers:[6]','numbers:[2]');replace('fleet(numbers=[6])','fleet(numbers=[2])');
replace('f.time(f.base+1500);','f.time(f.base+1500);const integration=await globalThis.line2IntegrationFixture(f,a);');
replace("const boarded=await result(owner,f.env,a.token,{op:'board',route,sequence:2});","await integration.beforeBoard();const boarded=await result(owner,f.env,a.token,{op:'board',route,sequence:2});await integration.afterBoard();");
replace("assert.ok(boarded.leaseId);const lease=boarded.leaseId;","assert.ok(boarded.leaseId);assert.match(boarded.seatId,/^v-city:[0-9]+$/);const lease=boarded.leaseId;const seatId=boarded.seatId;");
replace("SELECT boarding_receipt,route_key,cycle,vehicle_id FROM","SELECT boarding_receipt,route_key,cycle,vehicle_id,seat_id FROM");
replace("assert.equal(receipt.route_key,route);","assert.equal(receipt.route_key,route);assert.equal(receipt.seat_id,seatId);");
replace("assert.equal(replay.leaseId,lease);","assert.equal(replay.leaseId,lease);assert.equal(replay.seatId,seatId);");
replace("assert.equal(restored.leaseId,lease);","assert.equal(restored.leaseId,lease);assert.equal(restored.seatId,seatId);");
replace("assert.equal(delivered.state,'walking',JSON.stringify(delivered));","assert.equal(delivered.state,'walking',JSON.stringify(delivered));assert.equal(delivered.seatId,undefined);await integration.afterRelease();");
if(process.env.R895_OFFLINE_RECOVERY==='1')replace("const delivered=await result(owner,f.env,f.newToken,{op:'advance'});","f.time(f.clock.motionMs+120000);const delivered=await result(owner,f.env,f.newToken,{op:'advance'});");
await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
console.log('Exact R895 map asset dependencies verified:',used.size);

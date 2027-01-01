// Original concrete #1524 fleet writer + original #1261 source/SQL in-memory.
// Explicit synthetic six-source grants only; no real user or production issuer.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {composeAtomicGrantWriters} from './compose.mjs';
import {createIsolatedAtomicGrantConsumer,isolatedAtomicGrantAuthority} from './atomic-consumer.mjs';
process.env.CITY_NATIONAL='1';
const root=process.env.R895_OWNER_ROOT??fileURLToPath(new URL('../../../',import.meta.url)),p='development/society/';
const read=(r,k)=>fs.readFileSync(path.join(r,k),'utf8');
const fleet=read(process.env.R895_HANDOFF_ROOT,p+'world63-bus-fleet.mjs'),surface=read(root,p+'world63-bus-surface.mjs');
const consumerCode=fs.readFileSync(new URL('./atomic-consumer.mjs',import.meta.url),'utf8'),candidateDDL=fs.readFileSync(new URL('./candidate.sql',import.meta.url),'utf8');
const originalRegional=read(process.env.R895_REGIONAL_DDL_ROOT,p+'world63-regional-collision-coordinator-candidate.sql');
const priorSchema=read(process.env.R895_HANDOFF_ROOT,p+'fixtures/world63-regional-r850-native-schema.json');
const manifest=JSON.parse(fs.readFileSync(new URL('./asset-manifest.json',import.meta.url),'utf8')).assets;
const regionalPins=JSON.parse(read(process.env.R895_SOURCE_ROOT,'tools/fixtures/r866-bus-source-proof.json')).originalRegionalSourcePins,regional=Object.fromEntries(Object.keys(regionalPins).map(k=>[k,read(process.env.R895_REGIONAL_ROOT,k)]));
const sha=s=>createHash('sha256').update(s).digest('hex'),blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
assert.equal(blob(originalRegional),'31393d8741178cf94a9618f9b4dab2ad72710514');
assert.equal(blob(priorSchema),'439a51261a8bb9051f8824ea9db87dd52a37c9f7');
for(const [k,h] of Object.entries(regionalPins))assert.equal(sha(regional[k]),h,k);
const composed=composeAtomicGrantWriters(fleet,surface);
assert.equal(composed.mayMount,false);assert.throws(()=>composeAtomicGrantWriters(fleet+'\n',surface),/pin mismatch/);
assert.match(composed.fleet,/grantConsumer\?await grantConsumer.write/);assert.equal((composed.fleet.match(/grantConsumer\?await grantConsumer.write/g)||[]).length,3);
const rootURL=pathToFileURL(root+'/').href,site=path.join(root,'site'),prefix=pathToFileURL(site+'/').href;
const sources=new Map([...Object.entries(regional),[p+'world63-bus-fleet.mjs',composed.fleet],[p+'world63-bus-surface.mjs',composed.surface],[p+'world63-bus-atomic-grant-candidate.mjs',consumerCode]]);
const roots=(process.env.R895_ASSET_ROOTS??site).split(':').filter(Boolean);
let embedded=null;
if(process.env.R895_WORKER_MAIN){const bytes=fs.readFileSync(process.env.R895_WORKER_MAIN,'utf8');assert.equal(sha(bytes),'ce30158b3bce19bcc866a89768477d656b5b60ef62c8aa84a66627a29a96587b');embedded=new Map([...bytes.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(q=>[q[1].replace(/^\//,''),q[2]]));}
const used=new Set();
registerHooks({
 resolve(spec,ctx,next){if(spec.startsWith(rootURL)&&sources.has(decodeURIComponent(spec.slice(rootURL.length))))return{url:spec,shortCircuit:true};if(spec.startsWith('.')&&ctx.parentURL){const url=new URL(spec,ctx.parentURL);if(url.href.startsWith(rootURL)&&sources.has(decodeURIComponent(url.href.slice(rootURL.length))))return{url:url.href,shortCircuit:true};if(url.href.startsWith(prefix)&&manifest[url.pathname.slice(site.length+1)])return{url:url.href,shortCircuit:true}}return next(spec,ctx)},
 load(url,ctx,next){if(url.startsWith(rootURL)&&sources.has(decodeURIComponent(url.slice(rootURL.length))))return{format:'module',source:sources.get(decodeURIComponent(url.slice(rootURL.length))),shortCircuit:true};
 if(!url.startsWith(prefix))return next(url,ctx);const name=new URL(url).pathname.slice(site.length+1),h=manifest[name];if(!h)return next(url,ctx);
 let s=embedded?.has(name)?gunzipSync(Buffer.from(embedded.get(name),'base64')).toString('utf8'):null;
 if(!s)for(const base of roots)try{const v=fs.readFileSync(path.join(base,name),'utf8');if(sha(v)===h){s=v;break}}catch{}
 assert(s,'MISSING_EXACT '+name);assert.equal(sha(s),h,'asset '+name);used.add(name);return{format:'module',source:s,shortCircuit:true}}
});
const original=path.join(root,p+'world63-seat-owner-candidate.test.mjs'),base=pathToFileURL(original),fixture=fs.readFileSync(original,'utf8');
assert.equal(blob(fixture),'7bbb71cf049ee9d80ee3eb1d28d32bbd90d3ce78');
assert.equal(sha(read(root,p+'world63-bus-motion.sql')),'6b2c6c4d1e4a9b4da59c431f73b3eecb455816d1470cf225857cdccf427b0d9a');
// Load the same module URL as transformed fleet's private brand.
const ac=await import(new URL(p+'world63-bus-atomic-grant-candidate.mjs',rootURL).href);
const {regionalCellsForRect}=await import(new URL(p+'world63-regional-collision-coordinator.mjs',rootURL).href);
assert.equal(ac.createIsolatedAtomicGrantConsumer({},isolatedAtomicGrantAuthority),null);
const topology=sha(JSON.stringify(manifest)),issuer=sha('explicit-synthetic-six-source-bus-grant-v1'),seatIssuer=sha('explicit-synthetic-external-seat-source-v1');
const categories=['formal-motion','ordinary-street','private-commercial-moving','public-transit','registered-parked','closures-signals'];
globalThis.testGrantFixture=async({f,req,serverCityFleet,sceneSurface})=>{
 const db=f.sql;
 // Exact original regional table/first-frame and watermark invalidation
 // definitions (lease guard later not installed; no real grant issued).
 const receipt=JSON.parse(priorSchema).rows.find(x=>x.name==='world63_formal_motion_receipts');assert(receipt);db.exec(receipt.sql);
 db.exec(originalRegional.slice(0,originalRegional.indexOf('-- Single INSERT locks every requested cell')));
 for(const name of ['world63_region_frame_event_no_update_v1','world63_region_frame_event_no_delete_v1']){const line=originalRegional.split('\n').find(x=>x.startsWith('CREATE TRIGGER '+name));assert(line);db.exec(line)}
 db.exec(candidateDDL);
 const [a,b]=f.actors,route=f.line.runs[0].key,next=f.line.runs[1].key,vehicle=f.line.key;
 let selected=null,external=Array.from({length:34},(_,i)=>'v-city:'+(i+3)),surfaceVersion=1,serial=0;
 const consumer=ac.createIsolatedAtomicGrantConsumer({db:f.db,topologyHash:topology,expectedGrantOwnerHash:issuer,expectedSeatOwnerHash:seatIssuer,expectedCells:rect=>regionalCellsForRect(f.world,rect),fixture:'explicit-synthetic-six-source-bus-grant-v1'},ac.isolatedAtomicGrantAuthority);assert(consumer);
 assert.equal(ac.createIsolatedAtomicGrantConsumer({db:f.db,topologyHash:topology,expectedGrantOwnerHash:issuer,fixture:'production'},ac.isolatedAtomicGrantAuthority),null);
 const readSnapshot=async key=>({...key,version:surfaceVersion,vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:key.vehicleId?external:[],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},...(selected?{privateGrant:selected}:{})});
 assert.equal(serverCityFleet({world:f.world,db:f.db,numbers:[2],readSurface:sceneSurface(readSnapshot,{capturePrivateGrant:true}),grantConsumer:{db:f.db,write:()=>null}}),null);
 const owner=serverCityFleet({world:f.world,db:f.db,numbers:[2],readSurface:sceneSurface(readSnapshot,{capturePrivateGrant:true}),grantConsumer:consumer});assert(owner);
 const act=(name,who,...args)=>owner[name](req(who.token),f.env,...args);
 const ok=(r,n)=>{assert.equal(r.ok,true,n+': '+JSON.stringify(r));return r};
 const count=(table)=>db.prepare('SELECT count(*) n FROM '+table).get().n;
 const uses=()=>db.prepare('SELECT grant_id,lease_id,receipt_id,op,state FROM world63_bus_atomic_grant_use_candidate_v1 ORDER BY grant_id').all();
 const rides=()=>db.prepare('SELECT lease_id,boarding_receipt,uid,route_key,cycle,seat_id,delivered_motion_ms FROM world63_confirmed_bus_rides ORDER BY uid').all();
 const data=(who)=>db.prepare('SELECT * FROM world63_bus_motion WHERE uid=?').get(who.uid);
 const held=(who)=>db.prepare('SELECT * FROM world63_confirmed_bus_rides WHERE uid=? AND delivered_motion_ms IS NULL').get(who.uid);
 const insert=(table,cols,v)=>db.prepare('INSERT INTO '+table+'('+cols.join(',')+') VALUES('+v.map(()=>'?').join(',')+')').run(...v);
 function issue(who,op,event,overrides={}){
  const q=db.prepare("SELECT version,json_extract(body,'$.now') ms FROM society_world").get(),e=f.epoch.split(':'),epochId=e[0],epochAt=Number(e[1]),now=Date.now(),grantedRide=held(who);
  const px=op==='recover'?grantedRide.curb_x:Math.round(event.x),py=op==='recover'?grantedRide.curb_y:Math.round(event.y),rect=[px-320,py-320,px+320,py+320],cells=regionalCellsForRect(f.world,rect);
  assert(cells?.length,'actual original geometry cell survey');const refs=[];serial++;
  for(const {cellKey:cell,bounds} of cells){
   const [minX,minY,maxX,maxY]=bounds,head=db.prepare('SELECT revision FROM world63_region_frame_head_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?').get(epochId,epochAt,cell),revision=(head?.revision??0)+1,sources=[];
   for(const category of categories){const sourceOwner='synthetic-fixture:'+category,receiptId='fixture:'+serial+':'+cell+':'+category,sourceDigest=sha(receiptId);sources.push({category,sourceOwner,sourceRevision:revision,receiptId,sourceDigest,complete:true,payload:{}});
    const old=db.prepare('SELECT source_revision FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category=?').get(epochId,epochAt,cell,category);
    if(old)db.prepare("UPDATE world63_region_source_watermark_v1 SET source_revision=?,receipt_id=?,source_digest=?,valid=1,world_version=?,world_ms=?,clock_revision=?,from_real_ms=?,through_real_ms=?,from_motion_ms=?,motion_ms=? WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category=?").run(revision,receiptId,sourceDigest,q.version,q.ms,f.clock.revision,now-200,now-1,f.clock.motionMs-100,f.clock.motionMs,epochId,epochAt,cell,category);
    else insert('world63_region_source_watermark_v1',['epoch_id','epoch_at','cell_key','category','source_owner','source_revision','receipt_id','source_digest','valid','min_x','max_x','min_y','max_y','city','topology_hash','world_version','world_ms','clock_revision','from_real_ms','through_real_ms','from_motion_ms','motion_ms'],[epochId,epochAt,cell,category,sourceOwner,revision,receiptId,sourceDigest,1,minX,maxX,minY,maxY,0,topology,q.version,q.ms,f.clock.revision,now-200,now-1,f.clock.motionMs-100,f.clock.motionMs]);}
   const body=JSON.stringify({cellKey:cell,bounds,scope:{epochId,epochAt,worldVersion:q.version,worldMs:q.ms,city:0,topologyHash:topology,clockRevision:f.clock.revision},expectedRevision:revision-1,fromRealMs:now-200,throughRealMs:now-1,fromMotionMs:f.clock.motionMs-100,motionMs:f.clock.motionMs,sources}),frameHash=sha(body);
   insert('world63_region_frame_event_v1',['epoch_id','epoch_at','cell_key','city','topology_hash','min_x','max_x','min_y','max_y','world_version','world_ms','clock_revision','from_real_ms','through_real_ms','from_motion_ms','motion_ms','expected_revision','revision','frame_hash','frame_json'],[epochId,epochAt,cell,0,topology,minX,maxX,minY,maxY,q.version,q.ms,f.clock.revision,now-200,now-1,f.clock.motionMs-100,f.clock.motionMs,revision-1,revision,frameHash,body]);
   assert.equal(db.prepare('SELECT valid FROM world63_region_frame_head_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=?').get(epochId,epochAt,cell).valid,1);refs.push([cell,revision,frameHash]);
  }
  const r=grantedRide,grant={grant_id:'fixture-grant-'+serial,uid:who.uid,cid:who.cid,generation:who.generation,epoch_id:epochId,epoch_at:epochAt,topology_hash:topology,geometry_digest:r?.geometry_digest??data(who).topology,world_version:q.version,committed_world_ms:q.ms,world_ms:f.clock.worldMs,motion_ms:f.clock.motionMs,clock_revision:f.clock.revision,surface_version:surfaceVersion,
   op,vehicle_id:vehicle,route_key:r?.route_key??route,cycle:r?.cycle??event.cycle,scope_vehicle:op==='recover'?null:vehicle,surface_route:op==='recover'?r.route_key:event.route,surface_cycle:op==='recover'?r.cycle:event.cycle,city:0,min_x:rect[0],min_y:rect[1],max_x:rect[2],max_y:rect[3],
   source_hash:issuer,proof_hash:sha('fixture-proof:'+serial),source_digest:sha('fixture-source:'+serial),seat_source_hash:seatIssuer,seat_proof_hash:sha('fixture-seat-proof:'+serial),external_seats:JSON.stringify(op==='recover'?[]:external),frame_refs:JSON.stringify(refs),issued_real_ms:now-1,expires_real_ms:now+1800,...overrides};
  insert('world63_bus_atomic_grant_candidate_v1',Object.keys(grant),Object.values(grant));selected=grant.grant_id;return{id:selected,cell:refs[0][0],grant};
 }
 function denyNoChange(before,reason){assert.deepEqual(rides(),before,reason);assert.equal(db.prepare("SELECT count(*) n FROM world63_bus_atomic_grant_use_candidate_v1 WHERE state='reserved'").get().n,0);}
 const rejected=async(who,event,overrides,reason)=>{const before=rides(),n=uses().length;issue(who,'board',event,overrides);const r=await act('board',who,route,data(who).seq);assert.equal(r.ok,false,reason+JSON.stringify(r));denyNoChange(before,reason);assert.equal(uses().length,n,reason);};
 f.time(f.base+1500);ok(await act('place',a),'place A');ok(await act('place',b),'place B');
 f.time(f.base+1900);ok(await act('step',a,{direction:'east',sequence:1}),'step A');
 f.time(f.base+2000);ok(await act('wait',a,{route,sequence:2}),'wait A');assert.equal(ok(await act('capture',a,route),'first frame').doorOpen,false);
 f.time(f.base+2040);let event=ok(await act('capture',a,route),'second frame');assert.equal(event.doorOpen,true);
 assert.equal((await act('board',a,route,data(a).seq)).ok,false,'no private grant');denyNoChange([],'no grant');selected='unknown-durable-grant';assert.equal((await act('board',a,route,data(a).seq)).ok,false,'opaque unknown grant');denyNoChange([],'unknown grant');
 await rejected(a,event,{cid:'other-cid'},'wrong role');await rejected(a,event,{generation:2},'wrong generation');
 await rejected(a,event,{topology_hash:'b'.repeat(64)},'wrong topology');await rejected(a,event,{source_hash:'c'.repeat(64)},'wrong issuer');await rejected(a,event,{seat_source_hash:'f'.repeat(64)},'wrong seat proof owner');await rejected(a,event,{external_seats:JSON.stringify(['v-city:1'])},'external seats mismatch');
 await rejected(a,event,{cycle:event.cycle+1},'wrong run');await rejected(a,event,{motion_ms:f.clock.motionMs-1},'wrong motion');await rejected(a,event,{world_version:db.prepare('SELECT version FROM society_world').get().version+1},'wrong world version');await rejected(a,event,{clock_revision:f.clock.revision+1},'wrong clock revision');
 await rejected(a,event,{issued_real_ms:Date.now()-1700,expires_real_ms:Date.now()-1},'expired');
 await rejected(a,event,{min_x:7898337+5000,max_x:7898977+5000},'wrong physical region');
 const badRefs=issue(a,'board',event,{frame_refs:JSON.stringify([['missing-cell',1,'d'.repeat(64)]])});assert.equal((await act('board',a,route,data(a).seq)).ok,false,'unknown exact frame refs');denyNoChange([],'unknown refs');
 const revoked=issue(a,'board',event);f.db.beforeBatch=()=>db.prepare('UPDATE world63_region_frame_head_v1 SET valid=0 WHERE cell_key=?').run(revoked.cell);
 assert.equal((await act('board',a,route,data(a).seq)).ok,false,'atomic frame revocation');denyNoChange([],'atomic revocation');assert.equal(uses().length,0);
 const cancelled=issue(a,'board',event);f.db.beforeBatch=()=>db.prepare('UPDATE world63_bus_atomic_grant_candidate_v1 SET revoked=1 WHERE grant_id=?').run(cancelled.id);assert.equal((await act('board',a,route,data(a).seq)).ok,false,'explicit revoked grant');denyNoChange([],'explicit revocation');assert.equal(uses().length,0);
 issue(a,'board',event,{expires_real_ms:Date.now()+1000});f.db.delayAfterReserve=1250;assert.equal((await act('board',a,route,data(a).seq)).ok,false,'expired between reserve and original writer');assert.equal(f.db.lastBatch.reserve,1);assert.equal(f.db.lastBatch.original,0);denyNoChange([],'expired in same transaction');assert.equal(uses().length,0);
 issue(a,'board',event);const oldPerson=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.uid).body;f.db.beforeBatch=()=>db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','changed-before-transaction') WHERE kind='people' AND entity_id=?").run(a.uid);assert.equal((await act('board',a,route,data(a).seq)).ok,false,'role raced before transaction');denyNoChange([],'role race');db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(oldPerson,a.uid);assert.equal(uses().length,0);
 issue(a,'board',event);f.db.beforeBatch=()=>db.prepare("UPDATE society_entities SET body=json_set(body,'$.incident',json_object('stage','test')) WHERE kind='people' AND entity_id=?").run(a.uid);assert.equal((await act('board',a,route,data(a).seq)).ok,false,'eligibility raced before transaction');denyNoChange([],'eligibility race');db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(oldPerson,a.uid);assert.equal(uses().length,0);
 // Failure after successful original INSERT must roll back that very INSERT.
 const bad=issue(a,'board',event);f.db.failFinalize=true;
 assert.equal((await act('board',a,route,data(a).seq)).ok,false,'finalizer failure');assert.equal(f.db.faultOriginal,1,'original INSERT had actually succeeded before finalization failed');denyNoChange([],'whole batch rollback');assert.equal(uses().length,0);
 const granted=issue(a,'board',event);const board=ok(await act('board',a,route,data(a).seq),'actual original board');const ride=held(a);assert.equal(board.leaseId,ride.lease_id);assert.equal(uses().length,1);assert.equal(uses()[0].state,'consumed');assert.equal(uses()[0].receipt_id,ride.boarding_receipt);
 assert.equal(ok(await act('board',a,route,data(a).seq),'own replay').replay,true);assert.equal(uses().length,1);
 f.time(f.base+2050);ok(await act('step',b,{direction:'west',sequence:1}),'step B');
 f.time(f.base+2090);ok(await act('wait',b,{route,sequence:2}),'wait B');ok(await act('capture',b,route),'first competition frame');
 f.time(f.base+2140);event=ok(await act('capture',b,route),'second competition frame');assert.equal(event.doorOpen,true);
 selected=granted.id;assert.equal((await act('board',b,route,data(b).seq)).ok,false,'consumed other actor grant');
 const n=uses().length,full=issue(b,'board',event);assert.equal((await act('board',b,route,data(b).seq)).ok,false,'same seat full');assert.equal(uses().length,n);assert.equal(f.db.lastBatch.reserve,1,'actual reserve before original full refusal');assert.equal(f.db.lastBatch.original,0);assert.equal(f.db.lastBatch.finalize,0);
 assert.equal(rides().length,1);assert.equal(held(a).seat_id,ride.seat_id);
 // Original actual direct two-frame exit, not a time-only arrival.
 f.time(Math.ceil(ride.arrival_phase)+1);assert.equal(ok(await act('capture',a,next),'exit frame1').doorOpen,false);
 f.time(f.clock.motionMs+50);let exit=ok(await act('capture',a,next),'exit frame2');assert.equal(exit.doorOpen,true);
 selected=granted.id;assert.equal((await act('release',a)).ok,false,'old board grant not release');assert(held(a));
 const leave=issue(a,'release',exit);ok(await act('release',a),'direct release with correct grant');assert.equal(held(a),undefined);assert.equal(uses().filter(x=>x.grant_id===leave.id&&x.state==='consumed').length,1);
 assert.equal((await act('release',a)).ok,false,'repeat release');assert.equal(uses().length,2);
 // Next original cycle uses a fresh grant, not any old authorization.
 external=[];surfaceVersion++;
 f.time(f.base+f.policy.period+2000);ok(await act('capture',b,route),'next cycle first');
 f.time(f.clock.motionMs+50);event=ok(await act('capture',b,route),'next cycle second');assert.equal(event.doorOpen,true);
 selected=full.id;assert.equal((await act('board',b,route,data(b).seq)).ok,false,'obsolete prior cycle grant');assert.equal(held(b),undefined);
 issue(b,'board',event);ok(await act('board',b,route,data(b).seq),'fresh cycle grant');const rb=held(b);assert(rb);assert.equal(uses().length,3);
 f.time(Math.ceil(rb.arrival_phase)+1);ok(await owner.observeArrivals(f.env),'offline actual frame1');
 f.time(f.clock.motionMs+50);assert.equal(ok(await owner.observeArrivals(f.env),'offline actual frame2').opened,1);
 const window=db.prepare('SELECT * FROM world63_bus_arrival_windows WHERE lease_id=?').get(rb.lease_id);assert(window);
 f.time(f.clock.motionMs+120000);selected=null;assert.equal((await act('release',b)).ok,false,'no recovery grant');assert(held(b));
 const blocked=issue(b,'recover',null);assert.equal((await act('release',b)).ok,false,'actual occupied landing denies original recovery even with valid grant');assert(held(b));assert.equal(uses().length,3);assert.equal(f.db.lastBatch.reserve,1);assert.equal(f.db.lastBatch.original,0);
 // The first actor is still on the actual original curb; move him legally
 // using original street motion, never changing coordinates directly.
 const curb={x:rb.curb_x,y:rb.curb_y};selected=null;
 let clear=false;for(const direction of ['east','west','north','south']){for(let i=0;i<3;i++){f.time(f.clock.motionMs+400);await act('step',a,{direction,sequence:data(a).seq+1});const d=data(a);if(Math.abs(d.x-curb.x)>16.5||Math.abs(d.y-curb.y)>16.5){clear=true;break}}if(clear)break}assert(clear,'original curb occupant legally moved clear');
 const recover=issue(b,'recover',null);ok(await act('release',b),'actual historical-window recovery with current grant');assert.equal(held(b),undefined);assert.equal(uses().length,4);assert.equal(uses().find(x=>x.grant_id===recover.id).op,'recover');
 assert(db.prepare('SELECT token FROM world63_bus_surfaces WHERE world_epoch=? AND vehicle_id=?').get(f.epoch,'landing:'+rb.lease_id));
 assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE delta<>0').get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM world63_bus_atomic_grant_use_candidate_v1 WHERE state='reserved'").get().n,0);
 assert.throws(()=>db.prepare('DELETE FROM world63_bus_atomic_grant_use_candidate_v1 WHERE grant_id=?').run(granted.id),/cannot disappear/);
 console.log(JSON.stringify({fixture:true,actualRides:rides().length,consumed:uses().length,board:uses().filter(x=>x.op==='board').length,directExit:1,recover:1,negativeScopes:21,finalizerRollback:true,fullSeatCompetition:true,occupiedLandingRejected:true,oldRunRejected:true,actualSpatialCells:true,externalSeatProofBound:true,midTransactionExpiry:true,explicitRevocation:true,productionWrites:0}));
};
let s=fixture.slice(0,fixture.indexOf("test('isolated actual #333"));
s=s.replace(/from (["'])(\.\.?\/[^"']+)\1/g,(_,q,spec)=>'from '+q+new URL(spec,base).href+q);s=s.replaceAll('import.meta.url',JSON.stringify(base.href));
const a=s.indexOf('function localD1('),b=s.indexOf('function req(',a);
assert(a>=0&&b>a);
s=s.slice(0,a)+`function localD1(sql){
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async()=>sql.prepare(q).get(...args)??null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>({meta:{changes:sql.prepare(q).run(...args).changes}})});
 const d={prepare:q=>stmt(q),beforeBatch:null,failFinalize:false,lastBatch:null,faultOriginal:null,delayAfterReserve:0,async batch(stmts){
   if(d.beforeBatch){const fn=d.beforeBatch;d.beforeBatch=null;fn()}
   const fail=d.failFinalize;d.failFinalize=false;
   sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const [i,x] of stmts.entries()){if(fail&&i===2){d.faultOriginal=out[1].results.length;out.push({success:true,results:[]});continue}out.push(/RETURNING\\b/i.test(x.q)?{success:true,results:sql.prepare(x.q).all(...x.args)}:{success:true,meta:sql.prepare(x.q).run(...x.args),results:[]});if(i===0&&d.delayAfterReserve){const delay=d.delayAfterReserve;d.delayAfterReserve=0;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delay)}}
    d.lastBatch={reserve:out[0].results?.length??0,original:out[1].results?.length??0,finalize:out[2].results?.length??0};
    sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}
 }};return d;
}
`+s.slice(b);
s=s.replace('apricotLines[5],policy=apricotTiming[5]','apricotLines[1],policy=apricotTiming[1]');
s+="\ntest('R895 original line2 atomic grant writer consumption and CAS',async()=>{const f=await setup();try{await globalThis.testGrantFixture({f,req,serverCityFleet,sceneSurface})}finally{f.close()}});\n";
s+="\ntest('unconfigured original free owner still boards without candidate schema',async()=>{const f=await setup();try{const a=f.actors[0],owner=f.fleet([2]),route=f.line.runs[0].key;assert(owner);assert.equal(f.sql.prepare(\"SELECT count(*) n FROM sqlite_master WHERE name LIKE 'world63_bus_atomic_grant_%'\").get().n,0);f.time(f.base+1500);assert.equal((await owner.place(req(a.token),f.env)).ok,true);f.time(f.base+1900);assert.equal((await owner.step(req(a.token),f.env,{direction:'east',sequence:1})).ok,true);f.time(f.base+2000);assert.equal((await owner.wait(req(a.token),f.env,{route,sequence:2})).ok,true);assert.equal((await owner.capture(req(a.token),f.env,route)).doorOpen,false);f.time(f.base+2040);assert.equal((await owner.capture(req(a.token),f.env,route)).doorOpen,true);const b=await owner.board(req(a.token),f.env,route,2);assert.equal(b.ok,true,JSON.stringify(b));assert.equal(f.sql.prepare(\"SELECT count(*) n FROM world63_confirmed_bus_rides\").get().n,1);assert.equal(f.db.lastBatch,null);console.log('DEFAULT ORIGINAL NO GRANT SCHEMA PASS')}finally{f.close()}});\n";
await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
console.log('Exact R895 map dependencies:',used.size);

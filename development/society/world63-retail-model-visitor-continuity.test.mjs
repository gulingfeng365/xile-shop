import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}

import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
const qms=target+1000,scopeId='local-test';
function fixture(){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),knownDistrict={
  '83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee':'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4',
  '306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27':'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'};
 assert.equal(sha(bytes),knownDistrict[pin.manifestDigest],'exact known signed district only');
 const dm=openDistrict(JSON.parse(bytes)),lot=dm.locate('xlb-yd-xl-xlc-main-0001-10zz'),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:qms,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures()),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:args.slice(2).filter(ordinal=>materialized===true||Number.isSafeInteger(materialized)&&ordinal===materialized).map(ordinal=>({ordinal}))})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:(only=true)=>materialized=only};
}

import {createRetailModelVisitors,paintRetailModelVisitors} from '../../site/city2d-retail-model-visitors.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function setup(f,packet){
 let room='floor',mode='live-v1',stamp=0,calls=0,reply=packet,scope=scopeId,lot=f.lot;
 let pose={...f.floor,x:f.floor.plan.entry[0],y:f.floor.plan.entry[1]};
 const session={get scope(){return scope},pin:f.pin,map:{view:()=>f.view},lot:()=>lot,
  floor:()=>({pose:()=>pose}),scene:()=>room,population:async()=>{
   calls++;if(reply instanceof Error)throw reply;return reply;
  }};
 const model=createRetailModelVisitors(session,{enabled:true,mode:()=>mode,now:()=>stamp});
 return {model,calls:()=>calls,at:(t=qms,active=true)=>model.sample({active,worldMs:t,lot,pose}),
  stamp:t=>stamp=t,mode:v=>mode=v,room:v=>room=v,reply:v=>reply=v,
  pose:(x,y,level=1)=>pose={...f.floor,x,y,level},scope:v=>scope=v,lot:v=>lot=v};
}
function paint(models){
 const translations=[],labels=[],ellipses=[],lines=[];
 const ctx=new Proxy({globalAlpha:1,translate(x,y){translations.push([x,y])},
  ellipse(x,y,rx,ry){ellipses.push({x,y,rx,ry,alpha:this.globalAlpha})},
  fillText(text,x,y){labels.push({text,x,y,align:this.textAlign})},
  moveTo(x,y){lines.push([x,y])},lineTo(x,y){lines.push([x,y])}
 },{get(o,k){return k in o?o[k]:()=>{}}});
 paintRetailModelVisitors(ctx,models);
 return {translations,labels,ellipses,lines};
}
test('same genuine measured retail model remains visible when viewer reaches its lawful public route point',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),p=await f.call();assert.equal(p.available,true);assert.ok(p.retailStays.length);
 const s=setup(f,p);assert.equal(s.at().length,0);await settle();
 const initial=s.at(),ids=["anon-model-d005788167d202c3f267895e4ccd6c33a67d2abd9c1590a7ddde4068e51a05c2","anon-model-b6e20f9d33c4faced47a9097498cd87a10f24786171f3f743aa74cdda63fd792"];assert.deepEqual(initial.map(q=>q.id),ids);const m=initial[0];assert.ok(initial.every(q=>q.formalPresence===false));
 assert.equal(m.modelOnly,true);assert.equal(m.confirmedVisit,false);assert.equal(m.formalPurchase,false);
 for(const dx of [0,10,-10]){
  // Same exact authorized floor and same model point. No new person/route.
  s.pose(m.x+dx,m.y);const shown=s.at();
  assert.deepEqual(shown.map(q=>q.id),ids,'approaching either original model cannot reduce the verified visual number');
  assert.deepEqual(shown.map(q=>[q.x,q.y]),initial.map(q=>[q.x,q.y]));assert.equal(shown[0].nearViewer,true);
  const out=paint(shown);
  assert.deepEqual(out.translations,initial.map(q=>[q.x,q.y]));assert.equal(out.labels.length,2);
  assert.equal(out.labels[0].text,'模型');assert.ok(Math.abs(out.labels[0].x)>=25);
  assert.equal(Math.sign(out.labels[0].x),dx>0?-1:1);
  assert.ok(Math.abs(out.labels[0].x-dx)>20,'label stays beside the main avatar, not over its body');
  assert.ok(out.lines.length>=2);assert.ok(out.ellipses.every(v=>v.alpha<1));
 }
 assert.equal(s.calls(),1,'no read for approaching same authenticated model');
 // A retransmitted duplicate ID remains a single model even at overlap.
 s.model.clear();s.reply({...p,retailStays:[p.retailStays[0],p.retailStays[0]]});
 s.at();await settle();assert.equal(s.at().length,1);
 console.log(JSON.stringify({genuineSeal:p.sealSequence,measuredShop:f.lot.name,model:initial.length,nearVisible:2,unchangedAnchor:[m.x,m.y],formalPresence:false,formalWrites:0}));
});
test('transient read failure preserves only original valid same-floor model until original expiry, never increases cadence',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),p=await f.call(),ids=["anon-model-d005788167d202c3f267895e4ccd6c33a67d2abd9c1590a7ddde4068e51a05c2","anon-model-b6e20f9d33c4faced47a9097498cd87a10f24786171f3f743aa74cdda63fd792"];
 for(const error of [{ok:false,reason:'projection-timeout'},Object.assign(Error('gateway timeout'),{status:503}),new Error('network lost'),
  {...p,available:false,reason:'projection-deadline',plans:[],retailStays:[]}]){
  const s=setup(f,p);s.at();await settle();const first=s.at();assert.deepEqual(first.map(q=>q.id),ids);
  s.stamp(4501);s.reply(error);s.at(qms+2500);await settle();
  const kept=s.at(qms+3000);assert.deepEqual(kept.map(q=>q.id),ids,'still-valid same authorized packet must survive transient transport failure');
  const unchanged=setup(f,p);unchanged.at();await settle();assert.deepEqual(kept.map(q=>[q.id,q.x,q.y]),unchanged.at(qms+3000).map(q=>[q.id,q.x,q.y]),'same packet follows same actual route at same elapsed time');
  for(let t=4600;t<14995;t+=90){s.stamp(t);assert.deepEqual(s.at(qms+5000).map(q=>q.id),ids)}
  assert.equal(s.calls(),2);
  s.stamp(15000);assert.equal(s.at(qms+5000).length,0,'original 15-second TTL cannot be renewed');
  assert.equal(s.calls(),2);
 }
 const cold=setup(f,p);cold.reply(new Error('cold offline'));cold.at();await settle();
 for(let t=100;t<12000;t+=100){cold.stamp(t);assert.equal(cold.at().length,0)}
 assert.equal(cold.calls(),1,'no cold fabrication or high-frequency retry');cold.reply(p);cold.stamp(12000);cold.at();await settle();
 assert.deepEqual(cold.at().map(q=>q.id),ids);assert.equal(cold.calls(),2);
});
test('explicit auth rejection, malformed replies and scene/scope/time changes immediately remove retained model',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),p=await f.call(),ids=["anon-model-d005788167d202c3f267895e4ccd6c33a67d2abd9c1590a7ddde4068e51a05c2","anon-model-b6e20f9d33c4faced47a9097498cd87a10f24786171f3f743aa74cdda63fd792"];
 for(const error of [{ok:false,reason:'viewer-changed'},Object.assign(Error('Unauthorized'),{status:401}),
  Object.assign(Error('Forbidden'),{status:403}),Object.assign(Error('Bad request'),{status:400}),
  Object.assign(Error('Conflict'),{status:409}),Object.assign(Error('Rate limited'),{status:429}),new SyntaxError('malformed authenticated result'),
  {...p,viewerScope:'wrong'}, {...p,pin:null}]){
  const s=setup(f,p);s.at();await settle();assert.deepEqual(s.at().map(q=>q.id),ids);
  s.stamp(4501);s.reply(error);s.at();await settle();assert.equal(s.at().length,0);
 }
 for(const leave of [s=>s.room('street'),s=>s.pose(f.floor.plan.entry[0],f.floor.plan.entry[1],2),
  s=>s.mode('off'),s=>s.mode('historical-v1'),s=>s.scope('another-role'),s=>s.lot({...f.lot,id:'other-venue'})]){
  const s=setup(f,p);s.at();await settle();assert.deepEqual(s.at().map(q=>q.id),ids);
  s.stamp(4501);s.reply({ok:false,reason:'projection-timeout'});s.at();await settle();assert.deepEqual(s.at().map(q=>q.id),ids);
  leave(s);assert.equal(s.at().length,0);
  s.model.clear();await settle();
 }
 const s=setup(f,p);s.at();await settle();s.stamp(4501);s.reply({ok:false,reason:'projection-timeout'});s.at();await settle();
 assert.equal(s.at(target+300001).length,0,'five-game-minute freshness remains independent of wall TTL');
});
test('pure clustered painting uses exact original positions and explicit model count, never extra bodies or fake world coordinates',()=>{
 // Pure painter-only synthetic duplicate footprint test; not an actual
 // archive person or a production visit. The sampler tests real ID dedup.
 const m={id:'visual-a',x:200,y:200,nearViewer:true,labelSide:1},n={id:'visual-b',x:206,y:202,nearViewer:true,labelSide:1};
 const out=paint([m,n]);assert.deepEqual(out.translations,[[200,200]]);
 assert.equal(out.labels.length,1);assert.equal(out.labels[0].text,'模型×2');
 assert.ok(out.ellipses.some(p=>p.x===6&&p.y===2),'second model footprint remains its exact local coordinate');
});

test('valid newer same sealed floor packet ahead of local clock cannot blank the original still-valid retail model',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),oldOwner={...f.actor,clock:{...f.actor.clock,rate:1.5}},a=await f.call(oldOwner,oldOwner),clientMs=qms+16500,serverMs=clientMs+500;
 const owner={...oldOwner,clock:{...oldOwner.clock,worldMs:serverMs}};
 const b=await f.call(owner,owner);assert.ok(a.available&&b.available&&a.worldMs<b.worldMs);
 console.log(JSON.stringify({oldWorld:a.worldMs,newWorld:b.worldMs,localWorld:clientMs,oldScope:a.scope,newScope:b.scope,seal:a.sealSequence,oldStays:a.retailStays.map(p=>p.modelId),newStays:b.retailStays.map(p=>p.modelId),staysExact:JSON.stringify(a.retailStays)===JSON.stringify(b.retailStays),plansExact:JSON.stringify(a.plans)===JSON.stringify(b.plans)}));
 assert.equal(a.sealSequence,b.sealSequence);assert.deepEqual(a.retailStays,b.retailStays);assert.deepEqual(a.plans,b.plans);
 const s=setup(f,a);s.at();await settle();const original=s.at();assert.ok(original.length);
 s.stamp(11001);s.reply(b);const prior=s.at(clientMs);assert.deepEqual(prior.map(q=>q.id),original.map(q=>q.id));await settle();
 const after=s.at(clientMs);assert.deepEqual(after.map(q=>[q.id,q.x,q.y]),prior.map(q=>[q.id,q.x,q.y]));
 assert.deepEqual(s.at(serverMs).map(q=>q.id),original.map(q=>q.id));assert.equal(s.calls(),2);
});

async function actualHandoff(){
 const f=fixture(),oldOwner={...f.actor,clock:{...f.actor.clock,rate:1.5}},a=await f.call(oldOwner,oldOwner),clientMs=qms+16500,serverMs=clientMs+500;
 const owner={...oldOwner,clock:{...oldOwner.clock,worldMs:serverMs}},b=await f.call(owner,owner);
 assert.deepEqual(a.plans,b.plans);assert.deepEqual(a.retailStays,b.retailStays);
 const begin=async(reply=b)=>{const s=setup(f,a);s.at();await settle();assert.equal(s.at().length,2);s.stamp(11001);s.reply(reply);assert.equal(s.at(clientMs).length,2);await settle();return s};
 return {f,a,b,owner,clientMs,serverMs,begin};
}
test('clock handoff never renews original expiry, promotes only at actual new time, and never increases ordinary reads',{skip:!FIXTURE,timeout:60000},async()=>{
 const {b,clientMs,serverMs,begin}=await actualHandoff(),s=await begin();
 for(let stamp=11002;stamp<15000;stamp+=97){s.stamp(stamp);assert.equal(s.at(clientMs).length,2)}
 assert.equal(s.calls(),2);s.stamp(15000);assert.equal(s.at(clientMs).length,0,'original first packet expires at original wall TTL despite newer handoff');
 s.stamp(15001);assert.equal(s.at(serverMs).length,2,'new packet only begins at its own genuine elapsed time');assert.equal(s.calls(),2);
 const expired=await begin();expired.reply(Object.assign(Error('network lost'),{status:503}));expired.stamp(22002);assert.equal(expired.at(clientMs).length,0);await settle();
 assert.equal(expired.calls(),3);expired.stamp(26001);assert.equal(expired.at(serverMs).length,0,'expired or rejected pending proof cannot promote later');assert.equal(expired.calls(),3);
 const stale=await begin();assert.equal(stale.at(b.sealAsOfWorldMs+300001).length,0,'original immutable five-game-minute seal age always governs');
});
test('a materialized or changed proof cannot inherit visibility, while unchanged sibling identities survive unrelated real prefetch change',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,owner,clientMs,serverMs,begin}=await actualHandoff();f.materialize();const changed=await f.call(owner,owner);
 const empty=await begin(changed);assert.equal(empty.at(clientMs).length,0);assert.equal(empty.at(serverMs).length,0);
 assert.equal(empty.calls(),2);
 // Another real valid authoritative time in the same seal changes the
 // original prefetch phase evidence for a DIFFERENT resident. Only the
 // two separately re-attested byte-identical individual stays may bridge.
 const g=fixture(),p=await g.call(),client50=qms+225000,server50=client50+5000,latest={...g.actor,clock:{...g.actor.clock,worldMs:server50}},q=await g.call(latest,latest);
 assert.deepEqual(p.retailStays,q.retailStays);assert.notDeepEqual(p.plans,q.plans);
 const s=setup(g,p);s.at();await settle();s.stamp(4501);s.reply(q);const original=s.at(client50),stableIds=p.retailStays.map(x=>x.modelId),priorSame=original.filter(x=>stableIds.includes(x.id));assert.equal(priorSame.length,2);assert.ok(original.some(x=>!stableIds.includes(x.id)),'the unrelated prefetched model is actually distinct');await settle();
 const retained=s.at(client50);assert.deepEqual(retained.map(x=>[x.id,x.x,x.y]),priorSame.map(x=>[x.id,x.x,x.y]));
 assert.deepEqual(retained.map(x=>x.id),p.retailStays.map(x=>x.modelId));assert.ok(retained.every(x=>x.formalPresence===false&&x.formalPurchase===false));
 assert.equal(s.calls(),2);
 // The later packet takes over at its own actual time, without an extra
 // read. Absolute TTL and backoff are unchanged by the earlier tests.
 s.stamp(4502);assert.ok(s.at(server50).length);assert.equal(s.calls(),2);
 console.log(JSON.stringify({signedMap:g.pin.revision,actualSeal:p.sealSequence,old:[p.retailStays.map(x=>x.modelId),p.plans.map(x=>x.modelId)],new:[q.retailStays.map(x=>x.modelId),q.plans.map(x=>x.modelId)],unrelatedPlanChanged:true,priorVisual:original.length,unchangedRetained:retained.length,formalWrites:0}));
});
test('pending same-seal clock handoff fails closed on scope, exact rollback, mode, scene and definite or malformed owner denial',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,clientMs,serverMs,begin}=await actualHandoff();
 for(const leave of [s=>s.room('street'),s=>s.pose(f.floor.plan.entry[0],f.floor.plan.entry[1],2),s=>s.mode('off'),s=>s.mode('historical-v1'),s=>s.scope('another-role'),s=>s.lot({...f.lot,id:'other-venue'})]){
  const s=await begin();assert.equal(s.at(clientMs).length,2);leave(s);assert.equal(s.at(serverMs).length,0);await settle();assert.equal(s.at(serverMs).length,0);
 }
 const rollback=await begin();assert.equal(rollback.at(clientMs).length,2);rollback.reply({ok:false,reason:'viewer-changed'});assert.equal(rollback.at(qms).length,0);await settle();assert.equal(rollback.at(serverMs).length,0);
 for(const denial of [{ok:false,reason:'viewer-changed'},Object.assign(Error('Forbidden'),{status:403}),new SyntaxError('malformed authenticated result')]){
  const s=await begin();s.stamp(22002);s.reply(denial);assert.equal(s.at(clientMs).length,0);await settle();assert.equal(s.at(serverMs).length,0);assert.equal(s.calls(),3);
 }
});

test('same real retail proof remains visible across actual separately timed owner start and end rechecks',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),at=worldMs=>({...f.actor,clock:{...f.actor.clock,rate:1.5,worldMs}});
 const oldStart=qms,oldEnd=qms+300,newStart=qms+16500,newEnd=qms+17300,local=qms+16800;
 const a=await f.call(at(oldStart),at(oldEnd)),b=await f.call(at(newStart),at(newEnd));
 assert.ok(a.available&&b.available);assert.equal(a.scope.worldMs,oldStart);assert.equal(a.worldMs,oldEnd);assert.equal(b.scope.worldMs,newStart);assert.equal(b.worldMs,newEnd);
 assert.deepEqual(a.plans,b.plans);assert.deepEqual(a.retailStays,b.retailStays);assert.equal(a.sealSequence,b.sealSequence);assert.deepEqual(a.viewport,b.viewport);
 const s=setup(f,a);s.at(oldEnd);await settle();const first=s.at(oldEnd);assert.equal(first.length,2);
 s.stamp(11001);s.reply(b);const prior=s.at(local);assert.deepEqual(prior.map(q=>q.id),first.map(q=>q.id));await settle();
 const got=s.at(local);console.log(JSON.stringify({old:[a.scope.worldMs,a.worldMs],next:[b.scope.worldMs,b.worldMs],local,original:2,retained:got.length,sameSeal:a.sealSequence,exactPlans:true,reads:s.calls()}));
 assert.deepEqual(got.map(q=>[q.id,q.x,q.y]),prior.map(q=>[q.id,q.x,q.y]));
 s.stamp(15000);assert.equal(s.at(local).length,0,'original absolute deadline does not renew during real dual-owner handoff');
 s.stamp(15001);assert.deepEqual(s.at(newEnd).map(q=>q.id),first.map(q=>q.id));assert.equal(s.calls(),2);
});

test('dual-owner clock pairs outside immutable window, serial order, or owner proof all fail closed',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixture(),at=worldMs=>({...f.actor,clock:{...f.actor.clock,rate:1.5,worldMs}}),oldStart=qms,oldEnd=qms+300,newStart=qms+16500,newEnd=qms+17300,local=qms+16800;
 const a=await f.call(at(oldStart),at(oldEnd)),b=await f.call(at(newStart),at(newEnd));assert.ok(a.available&&b.available);
 const unordered=await f.call(at(qms+100),at(newEnd));assert.ok(unordered.available);assert.deepEqual(unordered.plans,a.plans);assert.deepEqual(unordered.retailStays,a.retailStays);
 const backwards=await f.call(at(newEnd),at(newStart));assert.equal(backwards.ok,false);assert.equal(backwards.reason,'viewer-changed');
 const expired=await f.call(at(target+299000),at(target+300001));assert.equal(expired.available,false);assert.equal(expired.reason,'sealed-model-stale');
 const viewer=await f.call(at(newStart),{...at(newEnd),scope:'other-viewer'});assert.equal(viewer.ok,false);
 f.materialize();const materialized=await f.call(at(newStart),at(newEnd));assert.ok(materialized.available);assert.equal(materialized.retailStays.length,0);
 const malformed=[{...b,scope:{...b.scope,worldMs:b.worldMs+1}},{...b,scope:{...b.scope,worldMs:b.sealAsOfWorldMs-1}},{...b,worldMs:b.sealAsOfWorldMs+300001},{...b,scope:null}];
 for(const reply of [unordered,backwards,expired,viewer,materialized,...malformed]){
  const s=setup(f,a);s.at(oldEnd);await settle();assert.equal(s.at(oldEnd).length,2);s.stamp(11001);s.reply(reply);assert.equal(s.at(local).length,2);await settle();
  assert.equal(s.at(local).length,0);assert.equal(s.at(newEnd).length,0,'no earlier or corrupt attestation reappears at proposed latest time');assert.equal(s.calls(),2);
 }
});

test('partial materialization in the original isolated owner read revokes exactly one actual sealed model immediately, not its unchanged sibling',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,a,owner,clientMs,serverMs,begin}=await actualHandoff(),original=a.retailStays.map(x=>x.modelId);
 const ordinals=f.checks.at(-1).slice(2);let reply=null;
 for(const ordinal of ordinals){
  f.materialize(ordinal);const candidate=await f.call(owner,owner);
  if(candidate.available&&candidate.retailStays.length===1&&original.includes(candidate.retailStays[0].modelId)){reply=candidate;break}
 }
 assert.ok(reply,'actual existing sealed owner re-read removes exactly one candidate with the original materialization veto');
 const remaining=reply.retailStays[0].modelId,old=a.retailStays.find(x=>x.modelId===remaining);
 assert.deepEqual(reply.retailStays[0],old);
 const s=await begin(reply);
 assert.deepEqual(s.at(clientMs).map(x=>x.id),[remaining]);
 assert.deepEqual(s.at(serverMs).map(x=>x.id),[remaining]);assert.equal(s.calls(),2);
});
test('a changed or duplicated individual and invalid newer packet metadata cannot borrow old model authority',{skip:!FIXTURE,timeout:60000},async()=>{
 const {b,clientMs,begin}=await actualHandoff(),[first,second]=b.retailStays;
 for(const reply of [
  {...b,retailStays:[{...first,retailWindow:{...first.retailWindow,leftWorldMs:first.retailWindow.leftWorldMs+1}},second]},
  {...b,retailStays:[first,second,first]},
  {...b,retailStays:[first,second,{...first,retailWindow:{...first.retailWindow,leftWorldMs:first.retailWindow.leftWorldMs+1}}]},
  {...b,retailStays:[second,first],plans:[...b.plans,{...first}]}
 ]){
  const s=await begin(reply);assert.deepEqual(s.at(clientMs).map(x=>x.id),[second.modelId],'only one uniquely same fully attested model remains');
  assert.equal(s.calls(),2);
 }
 for(const reply of [{...b,actualAttendance:1},{...b,actualPositions:[]},{...b,modelPopulation:1},
  {...b,samplingPolicy:'other-policy'},{...b,scope:{...b.scope,topologyRevision:b.scope.topologyRevision+1}},
  {...b,scope:{...b.scope,worldVersion:b.scope.worldVersion+1}},{...b,viewport:[b.viewport[0]+1,b.viewport[1]]}]){
  const s=await begin(reply);assert.equal(s.at(clientMs).length,0,'different or malformed authority cannot preserve old proof');
 }
});

test('current packet deduplicates identical same-kind proof, but conflicting repeated identity never picks the first or re-enters via a third row',{skip:!FIXTURE,timeout:60000},async()=>{
 const {f,b,clientMs,serverMs,begin}=await actualHandoff(),[first,second]=b.retailStays,
  contradiction={...first,retailWindow:{...first.retailWindow,leftWorldMs:first.retailWindow.leftWorldMs+1}};
 // In a same-signed, real owner packet, the repeated copy is a simulated
 // transport anomaly only. No synthetic resident/extra authority is used.
 const repeated={...b,retailStays:[first,second,first]};
 const exact=await begin(repeated);
 assert.deepEqual(exact.at(clientMs).map(x=>x.id),[second.modelId]);
 assert.deepEqual(exact.at(serverMs).map(x=>x.id),[first.modelId,second.modelId],'identical retransmission remains one current individual, never erased');
 const conflicting=[
  {...b,retailStays:[first,second,contradiction,first]},
  {...b,retailStays:[contradiction,second,first]},
  {...b,retailStays:[first,second],plans:[...b.plans,{...first}]}
 ];
 for(const packet of conflicting){
  const s=await begin(packet);
  assert.deepEqual(s.at(clientMs).map(x=>x.id),[second.modelId],'no repeated old proof is permitted to bridge');
  assert.deepEqual(s.at(serverMs).map(x=>x.id),[second.modelId],'conflict fails closed at actual new time; preserve the unique valid sibling');
  const cold=setup(f,packet);cold.at(serverMs);await settle();
  assert.deepEqual(cold.at(serverMs).map(x=>x.id),[second.modelId],'same protection without a prior packet');
 }
});

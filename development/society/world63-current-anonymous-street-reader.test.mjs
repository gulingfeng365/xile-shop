import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
import {region,simulate,width,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {formalPopSceneAuthority,createAnonymousCurrentStreetGeometry,formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority as A,readAnonymousStreetOrdinalCandidates,filterMaterializedAnonymousStreet,inspectAnonymousStreetSamplingOffsets,ANON_STREET_CAPS} from './world63-current-anonymous-street-reader.mjs';
import {sampleAnonymousCurrentStreetPlan,createAnonymousCurrentStreetOverlay,formatAnonymousCurrentStreetStatus} from '../../site/city2d-anonymous-current-street-overlay.js';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
const map=()=>expand(region(simulate(0)),0,()=>{});
function geometryAt(w,s,i=9403,j=11569,shift=0,samplingPolicy='public-only-v1'){
 const position=[i*width+420+shift,originY(j)+220],observer={room:'street',city:0,position},tiles=[];
 for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){const t=w.at((i+u)*width+420,originY(j+v)+220);if(t&&!tiles.some(x=>x.key===t.key))tiles.push(t)}
 return {observer,geometry:createAnonymousCurrentStreetGeometry({map:w,observer,visibleTiles:tiles,scope:s,samplingPolicy},formalPopSceneAuthority)}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}
test('real 25M sealed frame+descriptor+map route, frozen history and active elapsed walk; no formal writes',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),st=storage(f),reader=createCurrentAnonymousStreetReader({archive:st.archive,input:st.archive,enabled:()=>true}),w=map(),s=scope(1805065807469),g=geometryAt(w,s);assert.ok(g.geometry);assert.equal(formalDistrictAtScene(...g.observer.position,0),district);
 // Actual current world lags the seal: live view must be empty and not load lane.
 const stale=await reader.read({scope:s,mode:'live-v1',...g},A);assert.equal(stale.reason,'sealed-model-stale');assert.equal(stale.plans.length,0);assert.ok(!st.reads.some(k=>k.endsWith('.phase')));
 const start=performance.now(),historic=await reader.read({scope:s,mode:'historical-v1',...g},A);assert.equal(historic.available,true,JSON.stringify(historic));assert.equal(historic.modelPopulation,25000000);assert.equal(historic.districtPopulation,2342670);assert.ok(historic.plans.length>0&&historic.plans.length<=ANON_STREET_CAPS.plans,JSON.stringify(historic));assert.ok(historic.lanesRead<=3);assert.equal(historic.formalWrites,0);
 const p=historic.plans.find(q=>q.destination.name==='杏花书屋');assert.ok(p,JSON.stringify(historic.plans));assert.equal(p.intent,'shopping');assert.equal(p.direction,'outbound');assert.equal(p.pathPoints.length,60);assert.equal(p.startWorldMs,1805046193842);assert.equal(p.endWorldMs,1805047093842);
 assert.equal(Object.hasOwn(p,'ordinal'),false);assert.equal(Object.hasOwn(p,'registeredCid'),false);
 const privateOrdinals=readAnonymousStreetOrdinalCandidates(historic,A);assert.ok(privateOrdinals.includes(19294416));assert.equal(readAnonymousStreetOrdinalCandidates(historic,Symbol()),null);
 const filtered=filterMaterializedAnonymousStreet(historic,[19294416],A);assert.ok(!filtered.plans.some(q=>q.modelId===p.modelId));assert.equal(filtered.materializedOmitted,1);
 const q=sampleAnonymousCurrentStreetPlan(p,historic,s.worldMs),q2=sampleAnonymousCurrentStreetPlan(p,historic,s.worldMs+123456);assert.deepEqual(q,q2);assert.equal(q.step,0);assert.equal(q.formalPresence,false);assert.ok(g.geometry.sampleLegal([q.x,q.y]));
 // Test only the actual sealed model's valid time interval in an isolated
 // clock fixture. The official displayed world was not moved or backdated.
 const liveScope=scope(target+1000),liveG=geometryAt(w,liveScope),live=await reader.read({scope:liveScope,mode:'live-v1',...liveG},A),lp=live.plans.find(x=>x.modelId===p.modelId);
 assert.ok(lp);assert.deepEqual(lp.pathPoints,p.pathPoints);const t0=sampleAnonymousCurrentStreetPlan(lp,live,target+1000),t1=sampleAnonymousCurrentStreetPlan(lp,live,target+20000);assert.notDeepEqual([t0.x,t0.y],[t1.x,t1.y]);assert.equal(sampleAnonymousCurrentStreetPlan(lp,live,p.endWorldMs),null);
 const independent=await reader.read({scope:liveScope,mode:'live-v1',...geometryAt(w,liveScope,9403,11569,10)},A);const ip=independent.plans.find(x=>x.modelId===p.modelId);assert.ok(ip);assert.deepEqual(ip,lp);assert.deepEqual(sampleAnonymousCurrentStreetPlan(ip,independent,target+20000),t1);
 const bad=await reader.read({scope:s,mode:'historical-v1',...g},Symbol());assert.equal(bad.available,false);const cross=geometryAt(w,{...s,district:'YD-BC-01-D01'});assert.equal(cross.geometry,null);
 const empty=await reader.read({scope:s,mode:'historical-v1',...geometryAt(w,s,9395,11612)},A);assert.equal(empty.available,true);assert.equal(empty.plans.length,0);
 // Real raw frame -> gzip in a separate synthetic storage envelope only.
 const raw=f.byName.frame15.data,z=gzipSync(raw),newDigest=sha(z),d=JSON.parse(f.byName['district-seal'].data),n=JSON.parse(f.byName.nation.data),h=JSON.parse(f.byName.head.data);const li=d.lanes.findIndex(x=>x[3]===f.byName.frame15.sha);d.lanes[li][3]=newDigest;
 const db=Buffer.from(JSON.stringify(d)),dh=sha(db);n.districts.find(x=>x[0]===district)[1]=dh;const nb=Buffer.from(JSON.stringify(n)),nh=sha(nb);h.digest=nh;
 const modified=new Map(f.objects);modified.set(f.byName.frame15.key.replace(f.byName.frame15.sha,newDigest),z);modified.set(f.byName['district-seal'].key.replace(f.byName['district-seal'].sha,dh),db);modified.set(f.byName.nation.key.replace(f.byName.nation.sha,nh),nb);modified.set(f.byName.head.key,Buffer.from(JSON.stringify(h)));const gz=storage({...f,objects:modified});const gzipScene=await createCurrentAnonymousStreetReader({archive:gz.archive,input:gz.archive,enabled:()=>true}).read({scope:s,mode:'historical-v1',...g},A);assert.deepEqual(gzipScene.plans,historic.plans);
 const wrong=storage(f,key=>key===f.byName.frame15.key?Buffer.from(f.byName.frame15.data.map((x,i)=>i===100?x^1:x)):undefined);const fail=await createCurrentAnonymousStreetReader({archive:wrong.archive,input:wrong.archive,enabled:()=>true}).read({scope:s,mode:'historical-v1',...g},A);assert.equal(fail.available,false);assert.equal(fail.plans.length,0);
 // Exact browser controller logic in Node: no network per frame; old view
 // cancellation and region change never deliver an anonymous cached body.
 let stamp=0,calls=0;const wrap=(v)=>({...v,ok:true,viewerScope:'local-view',viewerCid:'local-role',viewerGeneration:1,viewport:{district,x:g.observer.position[0],y:g.observer.position[1]}});
 const overlay=createAnonymousCurrentStreetOverlay({now:()=>stamp,fetcher:async url=>{calls++;return Response.json(wrap(url.includes('historical-v1')?historic:live))}});
 const ctx=(time,region=district)=>({active:true,actorScope:'local-view',readScope:'local-view',cid:'local-role',generation:1,district:region,worldVersion,worldMs:time,x:g.observer.position[0],y:g.observer.position[1],topology:1,freshSeal:true,isWalkable:(x,y)=>g.geometry.sampleLegal([x,y])});
 overlay.setMode('historical-v1');overlay.update(ctx(s.worldMs));await new Promise(r=>setImmediate(r));const visual=overlay.update(ctx(s.worldMs));assert.equal(visual.length,1);assert.match(formatAnonymousCurrentStreetStatus(overlay.status(),visual.length),/历史投影，非当前在场/);const net=calls;for(let frame=0;frame<1000;frame++){stamp+=0.1;overlay.update(ctx(s.worldMs+frame*1000))}assert.equal(calls,net);assert.equal(overlay.update(ctx(s.worldMs,'YD-BC-01-D01')).length,0);
 let oldSignal,complete;const pending=createAnonymousCurrentStreetOverlay({now:()=>0,fetcher:async(_url,opts)=>{oldSignal=opts.signal;return new Promise(r=>complete=()=>r(Response.json(wrap(historic))))}});pending.setMode('historical-v1');pending.update(ctx(s.worldMs));await new Promise(r=>setImmediate(r));assert.ok(oldSignal&&!oldSignal.aborted);pending.setMode('off');assert.equal(oldSignal.aborted,true);complete();await new Promise(r=>setImmediate(r));assert.equal(pending.update(ctx(s.worldMs)).length,0);
 if(process.env.XILE_ANON_STREET_BROWSER_DATA)writeFileSync(process.env.XILE_ANON_STREET_BROWSER_DATA,JSON.stringify({historic,live,observer:g.observer,modelPath:p.pathPoints,actualSource:'R2 exact seal/frame/descriptor independently verified; local map route; no official actor or position'}));
 console.log(JSON.stringify({actualModelSeal:historic.sealSequence,actualPopulation:historic.modelPopulation,actualDistrictPopulation:historic.districtPopulation,visualPlans:historic.plans.length,checked:historic.checked,phaseMatches:historic.phaseMatches,routeAttempts:historic.routeAttempts,lanes:historic.lanesRead,actualDestination:p.destination.name,routePoints:p.pathPoints.length,liveMoves:true,historicalFrozen:true,sameOrdinalStable:true,materializedOmitted:true,crossDistrictDenied:true,staleLiveEmpty:true,emptyOriginalTile:true,gzipCompatible:true,corruptFrameRejected:true,ms:Math.round(performance.now()-start),formalWrites:0}));
});

const SEQ2=process.env.XILE_ANON_STREET_SEQ2_FIXTURE;
test('new genuine gzip sequence2 disjoint surveyed sampling yields a fresh eligible model path; no old model reuse',{skip:!SEQ2,timeout:60000},async()=>{
 const f=fixtures(SEQ2),st=storage(f),reader=createCurrentAnonymousStreetReader({archive:st.archive,input:st.archive,enabled:()=>true}),w=map(),s=scope(1805065807469),g=geometryAt(w,s,9403,11569,0,'surveyed-parity-v2');
 const start=performance.now(),r=await reader.read({scope:s,mode:'historical-v1',...g},A),coldMs=performance.now()-start,coldReads=st.reads.length;assert.equal(r.available,true,JSON.stringify(r));assert.equal(r.sealSequence,2);assert.equal(r.samplingPolicy,'surveyed-parity-v2');assert.ok(r.plans.length>0&&r.plans.length<=8,JSON.stringify(r));assert.ok(r.lanesRead<=3&&r.routeAttempts<=8&&coldReads<=10);assert.ok(r.plans.every(p=>p.sealSequence===2&&p.samplingPartition==='surveyed-even-v2'&&p.modelId!=='anon-model-c1f5f5a91cb4369c2e806b1f5d294b1a79224918f5e11f58a4383580b8e756e1'));
 const selected=readAnonymousStreetOrdinalCandidates(r,A);assert.ok(selected.includes(18427421),JSON.stringify(selected));const plan=r.plans[selected.indexOf(18427421)];assert.equal(plan.destination.name,'杏花书屋');assert.equal(plan.pathPoints.length,34);const pt=sampleAnonymousCurrentStreetPlan(plan,r,s.worldMs);assert.ok(pt&&g.geometry.sampleLegal([pt.x,pt.y]));
 const before=st.reads.length,warmStart=performance.now(),again=await reader.read({scope:s,mode:'historical-v1',...geometryAt(w,s,9403,11569,10,'surveyed-parity-v2')},A),warmMs=performance.now()-warmStart,warmReads=st.reads.length-before;assert.deepEqual(again.plans,r.plans);assert.ok(warmReads<=3);assert.deepEqual(sampleAnonymousCurrentStreetPlan(again.plans.find(x=>x.modelId===plan.modelId),again,s.worldMs),pt);
 const p0=JSON.parse(f.byName['district-source'].data).d.places[0],place={id:p0.id,kind:p0.kind,center:p0.center,areaKm2:p0.areaKm2,population:p0.population,first:0,last:p0.population};
 const surveyed=g.geometry.origins([place]),publicOrigins=geometryAt(w,s).geometry.origins([place]).map(o=>({...o,partition:'public-odd-v2'}));const all=new Set();for(const o of [...surveyed,...publicOrigins])for(const rank of inspectAnonymousStreetSamplingOffsets(o,place,A)){assert.equal(rank%2,o.partition==='surveyed-even-v2'?0:1);assert.ok(!all.has(rank));all.add(rank)}
 const stale=await reader.read({scope:s,mode:'live-v1',...g},A);assert.equal(stale.reason,'sealed-model-stale');
 const liveS=scope(1805061031409),live=await reader.read({scope:liveS,mode:'live-v1',...geometryAt(w,liveS,9403,11569,0,'surveyed-parity-v2')},A),lp=live.plans.find(x=>x.modelId===plan.modelId);assert.ok(lp);const l0=sampleAnonymousCurrentStreetPlan(lp,live,1805061031409),l1=sampleAnonymousCurrentStreetPlan(lp,live,1805061050409);assert.notDeepEqual([l0.x,l0.y],[l1.x,l1.y]);
 assert.equal(r.formalWrites,0);assert.equal(again.formalWrites,0);
 if(process.env.XILE_ANON_STREET_BROWSER_DATA_SEQ2)writeFileSync(process.env.XILE_ANON_STREET_BROWSER_DATA_SEQ2,JSON.stringify({historic:r,live,observer:g.observer,modelPath:plan.pathPoints,actualSource:'Real sequence2 gzip seal/descriptor and exact surveyed public route; not official actor presence'}));
 console.log(JSON.stringify({sequence:2,codec:'actual-gzip-v1',oldPublicGrid:0,theRealNewPlans:r.plans.length,ordinal18427421:true,destination:plan.destination.name,routePoints:plan.pathPoints.length,checked:r.checked,phaseMatches:r.phaseMatches,routeAttempts:r.routeAttempts,lanes:r.lanesRead,requestColdR2Gets:coldReads,requestWarmR2Gets:warmReads,coldMs:Math.round(coldMs),warmMs:Math.round(warmMs),disjointSampleOffsets:all.size,actualElapsedMoves:true,noOldPlanReuse:true,formalWrites:0}));
});

test('opt-in adds proven model shopping windows on genuine sealed input, bounded by existing filters and reads',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),base=storage(f),extra=storage(f),w=map(),s=scope(target+1000),g=geometryAt(w,s);
 async function read(st,includeRetailWindows){
  const r=createCurrentAnonymousStreetReader({archive:st.archive,input:st.archive,enabled:()=>true,includeRetailWindows});
  return r.read({scope:s,mode:'live-v1',...g},A);
 }
 const normal=await read(base,false),enhanced=await read(extra,true);
 assert.equal(normal.retailStays,undefined);assert.ok(normal.plans.every(p=>!p.retailWindow));
 assert.equal(enhanced.available,true);assert.ok(Array.isArray(enhanced.retailStays));
 const original=normal.plans.find(p=>p.destination.name==='杏花书屋');
 const p=enhanced.plans.find(p=>p.modelId===original?.modelId);
 assert.ok(p?.retailWindow);assert.deepEqual(p.pathPoints,original.pathPoints);
 assert.equal(p.retailWindow.enteredWorldMs,p.endWorldMs);assert.ok(p.retailWindow.leftWorldMs>p.endWorldMs);
 assert.equal(p.retailWindow.confirmedVisit,false);
 assert.ok(enhanced.plans.length+enhanced.retailStays.length<=ANON_STREET_CAPS.plans);
 const ids=readAnonymousStreetOrdinalCandidates(enhanced,A);
 assert.equal(ids.length,enhanced.plans.length+enhanced.retailStays.length);
 const none=filterMaterializedAnonymousStreet(enhanced,ids,A);assert.deepEqual(none.plans,[]);assert.deepEqual(none.retailStays,[]);
 assert.ok(enhanced.lanesRead<=ANON_STREET_CAPS.lanes&&enhanced.routeAttempts<=ANON_STREET_CAPS.routeAttempts);
 assert.equal(enhanced.formalWrites,0);
 console.log(JSON.stringify({genuineSeal:enhanced.sealSequence,realModelWindows:enhanced.plans.filter(x=>x.retailWindow).length,
  observedModelStays:enhanced.retailStays.length,baseFixtureReads:base.reads.length,enhancedFixtureReads:extra.reads.length,
  windowMinutes:(p.retailWindow.leftWorldMs-p.endWorldMs)/60000,formalWrites:0}));
});

test('nearby genuine phase-10 puts a bounded stay only in the retail channel; omit removes it there too',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),io=storage(f),r=createCurrentAnonymousStreetReader({archive:io.archive,input:io.archive,enabled:()=>true,includeRetailWindows:true});
 const w=map(),s=scope(target+1000),g=geometryAt(w,s,9403,11568);
 const dto=await r.read({scope:s,mode:'live-v1',...g},A);assert.equal(dto.sealSequence,1);
 assert.equal(dto.retailStays.length,1);const item=dto.retailStays[0];
 assert.ok(item.modelOnly&&!item.formalPresence&&!item.confirmedVisit&&!item.formalPurchase);
 assert.ok(item.retailWindow.enteredWorldMs<=target&&item.retailWindow.leftWorldMs>target);
 assert.equal((item.retailWindow.leftWorldMs-item.retailWindow.enteredWorldMs)/60000,48);
 assert.ok(!dto.plans.some(p=>p.modelId===item.modelId));assert.equal(item.cid,undefined);assert.equal(item.ordinal,undefined);
 assert.ok(g.geometry.sampleLegal(item.door));
 const result=filterMaterializedAnonymousStreet(dto,readAnonymousStreetOrdinalCandidates(dto,A),A);
 assert.equal(result.retailStays.length,0);assert.equal(result.plans.length,0);assert.equal(result.materializedOmitted,dto.plans.length+1);
 const old=await r.read({scope:scope(target+300001),mode:'live-v1',...g},A);assert.equal(old.available,false);assert.equal(old.retailStays,undefined);
 console.log(JSON.stringify({genuineSeal:dto.sealSequence,nearbyPhase10:dto.retailStays.length,modeledMinutes:48,verifiedDoorGeometry:true,actualCustomers:null}));
});

test('real checked-in Xile City supermarket geometry and archived phase10 share door and floor identity',{skip:!FIXTURE,timeout:60000},async()=>{
 const {openDistrict,readBlock}=await import('../../site/city2d-rebuild-district.js');
 const {streetGeometry}=await import('../map-versioning/rebuild/population/geometry.mjs');
 const {serviceFloor}=await import('../../site/city2d-rebuild-services.js');
 const {projectSealedShopThreshold,verifiedRetailPublicModel}=await import('../../site/city2d-sealed-shop-threshold.js');
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),file=process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root);
 const bytes=readFileSync(file);assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root)));assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const shard=JSON.parse(bytes),map=openDistrict(shard),place=shard.places.find(p=>p.id==='YD-XL-XLC/main/0001');
 const block=readBlock(shard,place,place.blocks[6955]),position=block.lots.find(l=>l.spec.use==='retail').point,observer={room:'street',city:0,position};
 const s={...scope(target+1000),topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},f=fixtures(),db=storage(f);
 const reader=createCurrentAnonymousStreetReader({archive:db.archive,input:db.archive,enabled:()=>true,includeRetailWindows:true});
 const result=await reader.read({scope:s,mode:'live-v1',observer,geometry:streetGeometry(map,position)},A);
 assert.equal(result.available,true);const p=result.retailStays.find(x=>x.venue==='xlb-yd-xl-xlc-main-0001-10zz');assert.ok(p);
 const lot=map.locate(p.venue),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 assert.equal(lot.name,'喜乐城超市 47951号');assert.deepEqual(p.sidewalk,lot.sidewalk);assert.deepEqual(p.door,lot.point);
 assert.equal(p.retailWindow.leftWorldMs-p.retailWindow.enteredWorldMs,75*60000);
 const packet={...result,ok:true,pin,worldMs:s.worldMs,viewerScope:'isolated'},view={...s,active:true,mode:'live-v1',scene:'floor',viewerScope:'isolated',city:0,venue:lot.id,pin,level:1,sealSequence:result.sealSequence,sealAsOfWorldMs:result.sealAsOfWorldMs};
 const inside=projectSealedShopThreshold({packet,plan:p,lot,floor,view});assert.ok(inside);assert.equal(inside.id,p.modelId);assert.equal(inside.formalPresence,false);assert.equal(inside.formalPurchase,false);assert.ok(verifiedRetailPublicModel(floor.spec,floor.plan,lot.id,inside),'R1103: the same already-sealed source may follow measured public retail aisles rather than stop in its foyer');
 assert.equal(projectSealedShopThreshold({packet,plan:p,lot,floor,view:{...view,venue:'wrong-shop'}}),null);
});

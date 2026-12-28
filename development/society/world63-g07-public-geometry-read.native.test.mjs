import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
import {
 publicFacilityGeometryDefinition,publicFacilityGeometryReadAuthority as token,
 readPublicFacilityGeometryCatalog as read,revalidatePublicFacilityGeometry as recheck,serializePublicFacilityGeometryCatalog as serialize
} from './world63-g07-public-geometry-read.mjs';
import {appendPublicFacilityGeometryPanel} from '../../site/city2d-g07-public-geometry-panel.js';
import {composePublicFacilityGeometryHooks,geometryHookPaths} from '../../tools/compose-world63-g07-public-geometry-hooks.mjs';
const q=city=>({city,worldVersion:100,processedMs:12345});
let city0;
let sharedMap;
test('R850 actual geometry validates the 12 archive shards city-by-city without formal claims',t=>{
 sharedMap=pilotSceneMap();
 const ids=new Set(),timings=[];let total=0,floors=0,counters=0,stair=0;
 for(let city=0;city<63;city++){
  const start=performance.now(),packet=read(sharedMap,q(city),token);assert.ok(packet,'city '+city);
  const p=serialize(packet,q(city),token);assert.deepEqual(p,packet);
  timings.push(performance.now()-start);
  assert.equal(p.definition,publicFacilityGeometryDefinition);assert.equal(p.unverifiedArchiveFacilities,0);assert.equal(p.dynamicDevelopmentsIncluded,false);
  assert.equal(p.operatingHours,null);assert.equal(p.staffing,null);assert.equal(p.effectiveCapacity,null);assert.equal(p.actualTransportCoverage,null);
  assert.equal(p.writes,0);assert.equal(p.authorizesEmployment,false);assert.equal(p.authorizesPay,false);assert.equal(p.authorizesDispatch,false);
  assert.equal(p.facilities.filter(r=>r.kind==='hospital').length,1);assert.equal(p.facilities.filter(r=>r.kind==='police-station').length,1);assert.equal(p.facilities.filter(r=>r.kind==='fire-station').length,1);
  for(const f of p.facilities){assert.equal(f.city,city);assert.ok(!ids.has(f.id));ids.add(f.id);total++;floors+=f.floors.length;counters+=f.floors.filter(row=>row.counterRouteVerified).length;stair+=f.floors.filter(row=>row.stairRouteVerified).length;}
  if(city===0)city0=p;
 }
 assert.deepEqual({total,floors,counters,stair,unique:ids.size},{total:1387,floors:4035,counters:4035,stair:2648,unique:1387});
 const sorted=timings.slice().sort((a,b)=>a-b);t.diagnostic(JSON.stringify({nativeCityReads:63,total,floors,counters,stair,medianMs:sorted[31],p95Ms:sorted[Math.ceil(63*.95)-1],maxMs:sorted.at(-1),sumMs:timings.reduce((s,t)=>s+t,0),notWorkerCapacity:true}));
});
test('reject moved live door or stale floor data rather than claim real availability',()=>{
 const map=sharedMap??pilotSceneMap(),packet=city0??read(map,q(0),token),old=packet.facilities.find(f=>f.id==='district-0-4');
 const a=address(0,4),tile=map.at(a.i*width,originY(a.j)),door=tile.stops[old.id];assert.ok(door);
 try{
  tile.stops[old.id]=[door[0]+48,door[1],...door.slice(2)];assert.equal(recheck(map,old,token),null);
  const changed=read(map,q(0),token);assert.equal(changed.unverifiedArchiveFacilities,1);assert.ok(!changed.facilities.some(f=>f.id===old.id));assert.ok(serialize(changed,q(0),token));
 }finally{tile.stops[old.id]=door;}
 const stale=structuredClone(packet.facilities.find(f=>f.id==='road-964043736'));stale.floors[0].workstations=1;stale.floors[0].visitorPositions=1;
 assert.equal(recheck(map,stale,token),null);assert.ok(recheck(map,packet.facilities.find(f=>f.id===stale.id),token));
});
test('scope, stale snapshot, tampered archive, duplicate and real capacity cannot cross serializer',()=>{
 const p=city0??read(pilotSceneMap(),q(0),token);assert.ok(p);
 assert.equal(read(sharedMap,q(0),Symbol()),null);assert.equal(read(sharedMap,q(63),token),null);assert.equal(serialize(p,{...q(0),worldVersion:101},token),null);
 assert.equal(serialize(p,q(0),Symbol()),null);
 for(const changes of [{city:1},{processedMs:3},{mappedArchiveFacilities:99},{currentVerifiedFacilities:99},{staffing:0},{actualTransportCoverage:1000},{authorizesEmployment:true}])assert.equal(serialize({...p,...changes},q(0),token),null);
 const bad=structuredClone(p);bad.facilities[0].name='虚构单位';assert.equal(serialize(bad,q(0),token),null);
 const dup=structuredClone(p);dup.facilities[1]=dup.facilities[0];assert.equal(serialize(dup,q(0),token),null);
 const clean=structuredClone(p);clean.facilities[0].internalUser='PRIVATE_TEST_ID';clean.facilities[0].floors[0].stationIds=['PRIVATE_TEST_STATION'];clean.db='PRIVATE_TEST_DB';
 const out=serialize(clean,q(0),token);assert.ok(out);assert.ok(!JSON.stringify(out).includes('PRIVATE_TEST'));
});
class El{constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.dataset={};this.style={};this.children=[];this.textContent='';}append(...x){this.children.push(...x);}}
const doc={createElement:t=>new El(doc,t)},flatten=el=>[el.textContent,...el.children.flatMap(flatten)].join('\n');
test('independent geometry panel separates present map from unknown operational fields and denies mismatch',()=>{
 const p=city0??read(pilotSceneMap(),q(0),token),host=new El(doc,'section');appendPublicFacilityGeometryPanel(host,p,q(0));
 const result=flatten(host);assert.match(result,/喜乐城中心医院/);assert.ok(result.includes(p.currentVerifiedFacilities+' / '+p.mappedArchiveFacilities));assert.match(result,/实际营业、在岗和有效服务容量：未知/);assert.match(result,/不包含动态开业设施/);
 const stale=new El(doc,'section');appendPublicFacilityGeometryPanel(stale,p,q(1));assert.match(flatten(stale),/暂不可核验/);assert.doesNotMatch(flatten(stale),/喜乐城中心医院/);
});
test('three exact source-owner hooks are opt-in, reversible and fail closed on changed pins',()=>{
 const input=Object.fromEntries(geometryHookPaths.map(path=>[path,readFileSync(new URL('../../'+path,import.meta.url),'utf8')]));
 const composed=composePublicFacilityGeometryHooks(input);assert.equal(Object.keys(composed.sources).length,3);assert.ok(Object.values(composed.proof).every(p=>p.reversible));
 const planning=composed.sources[geometryHookPaths[0]],feed=composed.sources[geometryHookPaths[1]],panel=composed.sources[geometryHookPaths[2]];
 assert.ok(planning.indexOf('readers.readFacilityGeometryCatalog(map,')<planning.indexOf('const final=await head(db,q)'));
 assert.match(feed,/serializePublicFacilityGeometryCatalog\(p.facilityGeometry,p,publicFacilityGeometryReadAuthority\)/);
 assert.match(panel,/appendPublicFacilityGeometryPanel\(body,r.facilityGeometry,r\)/);
 assert.throws(()=>composePublicFacilityGeometryHooks({...input,[geometryHookPaths[0]]:input[geometryHookPaths[0]]+'\n'}),/stale source pin/);
});

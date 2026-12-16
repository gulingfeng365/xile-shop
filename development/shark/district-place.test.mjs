import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {joinCandidatePlace,inspectCandidateLease} from './district-place.mjs';
import {projectSharedClock} from '../society/shared-clock.mjs';

const load=(root,path)=>import(pathToFileURL(resolve(root,path)).href);
const roots=['XILE_GEO','XILE_MACRO','XILE_CITY'].map(key=>{
  if(!process.env[key])throw new Error('Set XILE_GEO, XILE_MACRO and XILE_CITY to isolated checkouts');
  return process.env[key];
});
const [geo,macro,city]=roots;
const [space,{buildCandidateDemandFixture},{placeSnapshot},{addressFor},{create,act},{apartment},{cities}]=await Promise.all([
  load(geo,'development/world/space.mjs'),
  load(macro,'development/macro/district-input.mjs'),
  load(city,'development/society/places.mjs'),
  load(city,'site/city2d-room-links.js'),
  load(city,'development/society/model.mjs'),
  load(city,'site/city2d-atlas.js'),
  load(city,'site/city2d-jobs.js')
]);
const fixture=JSON.parse(await readFile(resolve(geo,'development/world/review/XL-GEO-1.0-rc1/r2-district-query-fixtures.json'),'utf8'));
const [interior,border]=fixture.samples;
const clock=projectSharedClock({worldMs:0,paused:true,rate:50,revision:1}).clock;
const context={eventId:'r2-join-isolated',clock};
const demand=buildCandidateDemandFixture();
const raw={
  buildingId:'isolated:qingrong:demo-home', settlementId:'YD-QL-04', settlementLevel:'city',
  floors:2, floorsKnown:true, capacity:0, capacityKnown:false, occupancyKnown:false,
  doorXY:[1,2], sourcePlotId:'isolated-qingrong-plot', revision:10,
  sourceBlock:{i:0,j:0,slot:0,key:0}, use:'residential'
};
const [place]=placeSnapshot({works:{example:{phase:'done',kind:'house',slot:0,place:raw}}});
const anchor={
  buildingId:place.buildingId, placeRevision:place.revision, sourcePlotId:place.sourcePlotId,
  frame:fixture.coordinateFrame, geoVersion:fixture.datasetVersion, sourceRevision:fixture.sourceRevision,
  cityId:'YD-QL-04', pointEastSouthKm:interior.pointEastSouthKm
};
const args={place,anchor,space,demand,context};

test('joins a completed synthetic CITY Place to actual GEO geometry and MACRO Demand',()=>{
  const room=addressFor(place.buildingId,2,'main',null,place.legacyAddress);
  const joined=joinCandidatePlace(args);
  assert.equal(room.legacyRoom,'isolated-qingrong-plot:2');
  assert.equal(joined.districtId,'YD-QL-04-D01');
  assert.equal(joined.demand.residents,84149);
  assert.equal(joined.demand.ruralHouseholds,null);
  assert.equal(joined.legacyAddress,place.legacyAddress);
  assert.equal(joined.canWrite,false);
  assert.equal(place.occupancyKnown,false);
});

test('does not infer district from local doorXY or choose one side of a shared border',()=>{
  assert.equal(joinCandidatePlace({...args,anchor:null}).code,'place-anchor-missing');
  const result=joinCandidatePlace({...args,anchor:{...anchor,pointEastSouthKm:border.pointEastSouthKm}});
  assert.deepEqual(result,{ok:false,code:'district-ambiguous',candidates:border.expectedCandidates});
  assert.equal(joinCandidatePlace({...args,anchor:{...anchor,pointEastSouthKm:[-100,-100]}}).code,'district-unlocated');
});

test('fails closed on stale metadata, non-current Place, or duplicate Demand',()=>{
  assert.equal(joinCandidatePlace({...args,place:{...place,revision:11}}).code,'place-anchor-stale');
  assert.equal(joinCandidatePlace({...args,place:{...place,state:'removed'}}).code,'place-not-active');
  assert.equal(joinCandidatePlace({...args,anchor:{...anchor,sourceRevision:'different'}}).code,'space-version-mismatch');
  assert.equal(joinCandidatePlace({...args,demand:{...demand,sourceRevision:'other'}}).code,'demand-version-mismatch');
  assert.equal(joinCandidatePlace({...args,context:{...context,clock:null}}).code,'space-unavailable');
  const duplicate=demand.districts.find(x=>x.districtId==='YD-QL-04-D01');
  assert.equal(joinCandidatePlace({...args,demand:{...demand,districts:[...demand.districts,duplicate]}}).code,'district-demand-missing-or-duplicate');
});

test('actual CITY lease stays unchanged; only explicit current unit links produce a preview',()=>{
  const s=create(0);
  act(s,'isolated-renter',{type:'lease',unit:450});
  const lease=s.people['isolated-renter'].lease;
  const placement=joinCandidatePlace(args);
  const unitCityId=cities[apartment(lease.unit).city].id;
  const opts={lease,tick:s.tick,unitCityId,placement};
  const before=JSON.stringify(s);
  assert.equal(unitCityId,'YD-QL-04');
  assert.equal(inspectCandidateLease(opts).code,'lease-place-link-missing');
  const link={...anchor,unit:lease.unit};
  assert.equal(inspectCandidateLease({...opts,link}).districtId,'YD-QL-04-D01');
  assert.equal(inspectCandidateLease({...opts,link}).canWrite,false);
  assert.equal(inspectCandidateLease({...opts,link:{...link,unit:451}}).code,'lease-place-link-mismatch');
  assert.equal(inspectCandidateLease({...opts,link,tick:lease.until}).code,'lease-missing-or-expired');
  assert.equal(JSON.stringify(s),before);
});

// Cheap cross-check of the versioned delivery. Run the full physical,
// behavioural and owner replays in README.md before issuing a new pin.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {verifyDirectory} from './verify-bundle.mjs';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {lookupRoute} from './review/lookup.js';

const root=fileURLToPath(new URL('./candidate/',import.meta.url));
const file=name=>JSON.parse(readFileSync(new URL('./review/evidence/'+name+'.json',import.meta.url)));
const pin=file('pin');
function evidence(name){
  const row=file(name);
  if(row.pin)assert.deepEqual(row.pin,pin,name);
  else assert.equal(row.revision,pin.revision,name);
  return row;
}
const {artifact,directory}=verifyDirectory(root,pin);
const {districts,summary}=artifact.manifest;
const {housing,services,streets}=summary;
const geometry=evidence('geometry');

test('the public directory, undivided release, land survey and physical audits agree',()=>{
  assert.equal(districts.length,296);
  assert.equal(pin.unitsPerMetre,24);
  assert.equal(artifact.manifest.status,'candidate');
  assert.equal(geometry.ok,true);
  assert.ok(geometry.baselineVerified&&geometry.externalPinMatched);
  assert.equal(geometry.releaseApproved,false);
  assert.equal(geometry.liveRightsVerified,false);
  assert.equal(geometry.parcels,housing.buildings+services.buildings);
  assert.equal(geometry.entrances,geometry.parcels);
  assert.equal(geometry.parking,streets.parking);
  const land=evidence('land');
  assert.equal(land.buildings,geometry.parcels);
  assert.equal(land.blocks,geometry.blocks);
  assert.equal(land.extensionBlocks,streets.extraBlocks);
  assert.ok(Math.abs(land.hectares*10000-geometry.areaM2.streetBlocks)<.01);
  const worker=evidence('worker'),viewer=evidence('viewer');
  assert.equal(worker.mapFiles,districts.length+2);
  assert.equal(worker.mapFiles,viewer.mapFiles);
  assert.equal(viewer.accessFiles,districts.length);
  assert.match(viewer.digest,/^[a-f0-9]{64}$/);
  assert.equal(worker.mapBytes,districts.reduce((n,d)=>n+d.bytes,0)+artifact.manifest.directory.bytes+
    readFileSync(new URL('./candidate/manifest.json',import.meta.url)).length);
  assert.equal(worker.releaseApproved,false);
  assert.equal(worker.authorizesWrite,false);
  const gate=file('gate');
  assert.equal(gate.reason,'live-head-unconfirmed');
  assert.ok(!gate.attempted&&!gate.authorizesWrite&&!gate.confirmed);
});

test('housing margins, built units, real floors and model activity are distinct',()=>{
  const a=evidence('housing'),b=evidence('interior'),c=evidence('interior-visit'),d=evidence('activity');
  assert.equal(a.actualOccupancy,null);
  assert.equal(a.actualIncome,null);
  assert.equal(a.paired.units,housing.units);
  assert.equal(a.paired.households+a.paired.reserves+a.paired.retainedSurplus,housing.units);
  const joint=Object.values(a.byIncomeAndSize).flat();
  assert.equal(joint.length,12);
  assert.equal(joint.flat().reduce((n,q)=>n+q,0),housing.households);
  assert.equal(joint.flat().reduce((n,q,i)=>n+q*(i%4+1),0),housing.people);
  assert.equal(b.templates,geometry.templates);
  assert.equal(c.buildings,b.templates);
  assert.equal(c.serviceLevels,b.serviceFloors);
  assert.equal(c.residentialLevels,b.housingFloors);
  assert.equal(d.fixture,true);
  assert.equal(d.districts,296);assert.equal(d.routed,4*d.districts);
  assert.equal(d.routed,d.entries);assert.equal(d.entries,d.exits);
  assert.equal(d.unreachable,0);
  assert.equal(evidence('walkers').districts,296);
});

test('every installed line, train, shared hub, entrance and access group is counted once',()=>{
  const runtime=evidence('metro').stats;
  const groups=new Set(),platforms=new Set(),gates=new Set(),lines=new Set(),trains=new Set();
  const landings=new Map();
  let distance=0;
  for(const ref of districts){
    const shard=artifact.district(ref.id);
    assert.equal(shard.shopping.doors.length,ref.summary.streets.shoppingDoors);
    assert.deepEqual(shard.metro.lines.map(l=>l.id),ref.lines);
    for(const src of shard.metro.lines){
      assert.ok(!lines.has(src.id));lines.add(src.id);
      for(const s of src.stations)for(const g of [s,...s.exits??[]]){
        landings.set(g.id,{district:ref.id,line:src.id,station:s.id,plot:g.plotId});
      }
      const line=compileMetroLine(src);
      distance+=line.lengthM+(line.returnTrack?line.returnLengthM:0);
      for(const v of line.vehicles)trains.add(v.id);
      for(const s of line.stations){
        platforms.add(s.id);groups.add(s.hub??s.id);gates.add(s.hub??s.id);
        for(const extra of s.exits)gates.add(extra.id);
      }
    }
  }
  assert.equal(groups.size,runtime.physicalStations);
  assert.equal(platforms.size,runtime.stations);
  assert.equal(gates.size,runtime.publicEntrances);
  assert.equal(trains.size,runtime.vehicles);
  assert.equal(lines.size,runtime.lines);
  assert.ok(Math.abs(distance-runtime.trackM)<.00001);
  assert.equal(runtime.lines,streets.metroLines);
  assert.equal(runtime.runs,2*trains.size);
  assert.equal(runtime.hostedVisits,runtime.resumedTrips);
  assert.equal(runtime.livePassengers,null);
  assert.equal(evidence('city').stats.interchanges,platforms.size-groups.size);
  assert.equal(evidence('itineraries').summary.verifiedDirections,2*streets.extraBuildings);
  assert.equal(evidence('terminals').summary.terminals,streets.terminalDoors);
  assert.equal(evidence('transit').summary.maxDoorShiftM,0);
  const shopping=evidence('shopping-replay'),cuts=evidence('settlements');
  assert.equal(shopping.mode,'all');
  assert.equal(shopping.stats.replayedHomes,streets.shoppingDoors);
  assert.equal(shopping.stats.directions,2*streets.shoppingDoors);
  assert.ok(shopping.stats.maxAccessM<=800);
  assert.equal(cuts.pending,0);
  assert.equal(cuts.walks+cuts.passages+cuts.rail+cuts.galleries,505);
  const checked=evidence('interchanges'),seen=new Set(),plots=new Set();
  let max=0,secondary=0,alternate=0;
  for(const {id,out,back,district} of checked.journeys){
    assert.ok(!seen.has(id));seen.add(id);
    assert.equal(out.legs.length,2);
    assert.deepEqual(back.legs,out.legs.map(([l,a,b])=>[l,b,a]).reverse());
    const gates=out.legs.flatMap(([line,from,to])=>{
      const pair=[landings.get(from),landings.get(to)];
      for(const g of pair){
        assert.equal(g.line,line);assert.equal(g.district,district);
        plots.add(g.plot);
      }
      assert.notEqual(pair[0].station,pair[1].station);
      return [from,to];
    });
    if(gates.some(id=>landings.get(id).station!==id))secondary++;
    if(landings.get(gates[1]).plot!==landings.get(gates[2]).plot)alternate++;
    for(const q of [out,back]){
      assert.equal(q.metres.length,3);
      assert.ok(q.metres.every(n=>n>=0&&n<=800));
      max=Math.max(max,q.metres[1]);
    }
  }
  assert.equal(checked.homes,evidence('services-national').stats.transfer);
  assert.equal(checked.homes,seen.size);
  assert.equal(checked.directions,2*seen.size);
  assert.equal(checked.maxChangeM,max);
  assert.equal(checked.alternatePlots,alternate);
  assert.equal(checked.secondary,secondary);
  assert.equal(checked.plots,plots.size);
});

test('address and asset counts cannot silently become ownership or occupancy evidence',()=>{
  const a=evidence('allocations'),c=evidence('compatibility');
  assert.deepEqual(a.basePin,file('survey-pin'));
  assert.equal(a.retiredParking,0);
  assert.equal(a.doors,geometry.parcels);
  assert.equal(a.oldDoors,directory.reduce((n,d)=>n+d.doors.length,0));
  assert.equal(a.oldDoors,c.doors);
  assert.equal(evidence('frontage').reviewed,c.doors);
  assert.equal(c.oldHomeKeys,geometry.oldHomeKeys);
  assert.equal(c.syntheticRoundTrips,c.doors+c.oldHomeKeys+c.restorableFloors);
  assert.equal(c.restorableFloors+c.stationFacadeOnlyFloors,c.oldFloors);
  assert.equal(c.completeProceduralEnumeration,false);
  for(const field of ['verifiedLivePositions','verifiedTitles','verifiedLeases','verifiedVehicleAssignments'])
    assert.equal(c[field],null);
  assert.equal(c.writes,0);
  assert.equal(c.authorizesWrite,false);
});

test('every district proves a walk or measured rail access for every installed residential door',()=>{
  const {scope,ok,capM,maxM,stats,districts:proof,occupancy,writes}=evidence('services-national');
  assert.equal(scope,'all-residential-doors');
  assert.equal(ok,true);
  assert.equal(occupancy,null);assert.equal(writes,0);
  assert.equal(capM,800);assert.ok(maxM<=capM);
  assert.deepEqual(proof.map(d=>d.id),districts.map(d=>d.id));
  const counted={};
  for(const [i,{total,stats:local,proofDigest}] of proof.entries()){
    const {housing:h,streets:r}=districts[i].summary;
    assert.match(proofDigest,/^[a-f0-9]{64}$/);
    assert.equal(total.pending,0);
    assert.equal(total.homes,h.buildings);
    assert.equal(total.units,h.units);
    assert.equal(total.walk+total.rail,total.homes);
    assert.equal(local.local.rail,r.shoppingDoors);
    assert.equal(local.rural.places,r.ruralRoutes);
    for(const [key,n] of Object.entries(total)){
      if(key.startsWith('max')){
        assert.ok(n<=capM);
        counted[key]=Math.max(n,counted[key]??0);
      }else counted[key]=n+(counted[key]??0);
    }
  }
  assert.deepEqual(counted,stats);
  assert.equal(stats.homes,housing.buildings);
  assert.equal(stats.units,housing.units);
  const viewer=evidence('viewer');
  for(const key of ['homes','walk','rail','transfer','passage'])assert.equal(viewer.routes[key],stats[key]);
  // Invalid prefixes, legacy tokens in the wrong settlement and partial
  // serials must not inherit the trip of another residential address.
  const sample={destinations:[['market',[],null,null]],
    places:{a:{prefix:'xlb-a-',slots:[null,[0,124.875,1]]},b:{prefix:'xlb-b-',slots:[]}},
    originals:{old:['a',[0,5]]}};
  assert.equal(lookupRoute(sample,'old','a').approachM,5);
  assert.equal(lookupRoute(sample,'xlb-a-1','a').passages,1);
  for(const id of ['old','xlb-a-1'])assert.equal(lookupRoute(sample,id,'b'),null);
  for(const id of ['xlb-b-1','xlb-a-01','xlb-a-1#101','xlb-a-1!','toString','__proto__'])
    assert.equal(lookupRoute(sample,id,'a'),null);
});

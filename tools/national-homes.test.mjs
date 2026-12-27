import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildNationalHomes,summarizeHomes} from './national-homes-build.mjs';
import {homeAt,resolveHome,buildingAt,settlements} from '../development/society/national-life/city2d-national-homes.js';

const cities = JSON.parse(JSON.stringify(buildNationalHomes()));
const source = new Map(JSON.parse(readFileSync(new URL('../design/world/settlements.json',import.meta.url)))
  .map(r=>[r.id,r]));
const quota = JSON.parse(gunzipSync(Buffer.from(readFileSync(new URL(
  '../development/society/residential-registration/evidence/urban-quota-plan.json.gz.b64',
  import.meta.url),'utf8'),'base64')));

test('Every district class keeps its household histogram, local population, stock and occupancy', () => {
  assert.equal(cities.length,63);
  assert.equal(cities.flatMap(s=>s.districts).length,296);
  const total=summarizeHomes(cities.map(s=>s.summary));
  assert.equal(total.people,25000000);
  assert.equal(total.households,13227834);
  assert.equal(total.baseUnits,10879469);
  assert.equal(total.buildings-total.addedBuildings,3260072);
  assert.equal(total.tenantTarget,1719618);
  assert.equal(total.ownerTarget,11508216);
  assert.equal(total.units,total.households+total.spare);
  assert.equal(total.beds,total.people+total.spare);
  assert.equal(total.shortage,0);
  assert.equal(summarizeHomes(cities.map(s=>s.urban)).people,19289129);
  assert.equal(summarizeHomes(cities.map(s=>s.rural)).people,5710871);
  const all = cities.flatMap(settlements);
  assert.equal(all.length,18138);
  assert.equal(new Set(all.map(r=>r.settlementId)).size,source.size);
  const byClass=Map.groupBy(all,r=>r.district+'/'+r.kind);
  for(const d of quota.districts) for(const c of d.classes) {
    const stats=summarizeHomes(byClass.get(d.district+'/'+c.kind)??[]);
    assert.deepEqual(stats.bySize,c.bySize);
    assert.equal(stats.people,c.people);
    assert.equal(stats.households,c.households);
  }
  for(const r of all) {
    const s=source.get(r.settlementId);
    assert.equal(r.people,s.population);
    assert.equal(r.district,s.districtId);
    assert.deepEqual(r.center,s.center);
    assert.deepEqual(r.homes,s.homes);
    assert.deepEqual(r.levels,s.floors);
    assert.deepEqual(r.perFloor,s.perFloor);
    assert.equal(r.baseUnits,s.housingUnits);
    assert.equal(r.units,Math.max(s.housingUnits,Math.ceil(100*r.households/r.occupancyPercent)));
    if(r.locality==='rural') assert.equal(r.addedHomes[2],0);
  }
  console.log(total);
});

test('Addresses cannot alias another settlement, city, floor or street door', () => {
  const snapshot=cities[0], first=settlements(snapshot)[0];
  assert.equal(homeAt(snapshot,-1),null);
  assert.equal(homeAt(snapshot,0.25),null);
  assert.equal(homeAt(snapshot,snapshot.summary.units),null);
  assert.equal(buildingAt(snapshot,first.settlementId,0),null);
  assert.equal(buildingAt(snapshot,first.settlementId,first.buildings+1),null);
  const home=homeAt(snapshot,first.start);
  assert.equal(home.type,'detached');
  assert.equal(home.onMap,false);
  assert.equal(home.mayAllocate,false);
  assert.equal(home.actualTenancy,null);
  assert.equal(home.actualOwnership,null);
  assert.equal(resolveHome(cities[1],home.homeId),null);
  for(const id of ['road-1#101',home.homeId+'\n',home.homeId.replace('/B1','/B01'),
    home.homeId.replace('#101','#201'),home.homeId.replace('#101','#102'),null])
    assert.equal(resolveHome(snapshot,id),null);
  for(const s of cities) {
    const n=s.summary.units;
    for(const i of [0,Math.floor(n/2),n-1]) {
      const u=homeAt(s,i);
      assert.deepEqual(resolveHome(s,u.homeId),u);
    }
  }
});

test('Stream every door and round-trip via its stable design key',()=>{
  let visits=0;
  for(const city of cities) {
    let pos=0;
    for(const row of settlements(city)) {
      assert.equal(row.start,pos);
      const bins=[0,0,0,0];
      let singleTenants=0,multiTenants=0,owners=0,spare=0,levels=0,extra=0;
      for(let b=1;b<=row.buildings;b++) {
        const shell=buildingAt(city,row.settlementId,b);
        assert.equal(shell.first,pos);
        levels+=shell.levels;
        if(shell.added)extra+=shell.units;
        for(let slot=0;slot<shell.units;slot++,pos++) {
          const u=homeAt(city,pos);
          const expectFloor=1+Math.floor(slot/shell.perFloor);
          const expectRoom=100*expectFloor+slot%shell.perFloor+1;
          if(u.building!==b || u.floor!==expectFloor || u.room!==expectRoom ||
             u.added!==shell.added || u.settlementId!==row.settlementId ||
             u.onMap || u.mayAllocate || resolveHome(city,u.homeId)?.index!==pos)
            assert.fail('Bad design door '+u.homeId);
          if(u.tenure==='reserve') {spare++;continue;}
          bins[u.beds-1]++;
          if(u.tenure==='owned')owners++;
          else if(u.tenure==='rental') u.beds===1 ? singleTenants++ : multiTenants++;
          else assert.fail('Unknown tenure quota');
        }
      }
      assert.equal(levels,row.floors);
      assert.equal(extra,row.addedUnits);
      assert.deepEqual(bins,row.bySize);
      assert.equal(singleTenants,row.singleTenants);
      assert.equal(multiTenants,row.multiTenants);
      assert.equal(owners,row.ownerTarget);
      assert.equal(spare,row.spare);
      assert.equal(pos,row.start+row.units);
    }
    assert.equal(pos,city.summary.units);
    visits+=pos;
  }
  console.log({verifiedDesignAddresses:visits});
});

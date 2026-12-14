import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {createIntercityPlanner, planningTime} from '../../../site/intercity-plan/planner.mjs';
const data = JSON.parse(readFileSync(new URL('../../../site/intercity-plan/catalog-v0.2.json', import.meta.url), 'utf8'));
const make = d => createIntercityPlanner(d,{cryptoProvider:webcrypto});
const p = await make(data);

test('exact approved catalogue: 12 states, 63 cities, 296 districts; no invented anchors', () => {
  assert.deepEqual([p.states.length,p.cities.length,p.districts.length,p.lines.length],[12,63,296,16]);
  for (const d of p.districts) {
    const r = p.resolve(d.id);
    assert.equal(r.city.id,d.parentId);
    assert.equal(r.state.id,r.city.parentId);
    assert.equal(r.access,'district-connection-unplanned');
  }
  assert.equal(p.resolve('YD-XL'),null);
  assert.equal(p.resolve('YD'),null);
  for (const local of ['银杏路','石桥邮局','南湾港','东湖花市','ginkgo','post','harbor','market']) assert.equal(p.resolve(local),null);
});
test('sealed geography, typed line validity, covered network', async () => {
  const rename = structuredClone(data);
  rename.territories.find(v=>v.id==='YD-XL-XLC').name='临时假名';
  await assert.rejects(make(rename),/TERRITORY_SNAPSHOT_MISMATCH/);
  const parent = structuredClone(data);
  parent.territories.find(v=>v.id==='YD-XL-XLC-YX').parentId='YD-SY-01';
  await assert.rejects(make(parent),/TERRITORY_SNAPSHOT_MISMATCH/);
  const badStation = structuredClone(data);
  badStation.lines[0].stops[0]='YD-XL-XLC-YX';
  await assert.rejects(make(badStation),/INVALID_LINE/);
  const duplicate = structuredClone(data);
  duplicate.lines[1].id=duplicate.lines[0].id;
  await assert.rejects(make(duplicate),/INVALID_LINE/);
  const isolated = structuredClone(data);
  isolated.lines=isolated.lines.filter(l=>l.category==='regional');
  await assert.rejects(make(isolated),/DISCONNECTED_NETWORK/);
  const missed = structuredClone(data);
  missed.lines=missed.lines.filter(l=>l.id!=='R-BC');
  await assert.rejects(make(missed),/UNSERVED_CITY/);
});
test('named direct, reverse and through rides', () => {
  const direct=p.plan({fromId:'YD-XL-XLC',toId:'YD-HT-01',departMinute:480});
  assert.equal(direct.legs[0].departureMinute,480);
  assert.equal(direct.arrivalMinute,577);
  assert.equal(direct.transfers,0);
  assert.equal(direct.mode,'planning-only');
  assert.equal(Object.hasOwn(direct,'price'),false);
  const reverse=p.plan({fromId:'YD-YJ-01',toId:'YD-XL-XLC',departMinute:480});
  assert.equal(reverse.legs[0].direction,'reverse');
  assert.equal(reverse.transfers,0);
  assert.deepEqual(reverse.legs[0].throughCityIds,['YD-CG-01','YD-HT-01']);
});
test('district access remains unplanned and late query rolls to next day', () => {
  const overnight=p.plan({fromId:'YD-XL-XLC-YX',toId:'YD-HT-06',departMinute:1320});
  assert.equal(overnight.from.territory.name,'银杏区');
  assert.equal(overnight.from.city.name,'喜乐城');
  assert.equal(overnight.from.access,'district-connection-unplanned');
  assert.equal(overnight.legs[0].departureMinute,1800);
  assert.equal(planningTime(overnight.arrivalMinute),'第2日 11:05');
  assert.equal(overnight.transfers,1);
  assert.equal(p.plan({fromId:'YD-XL-XLC-YX',toId:'YD-XL-XLC-DH',departMinute:480}).status,'same-city');
  assert.equal(p.plan({fromId:'YD-XL-XLC-YX',toId:'YD-HT-06',departMinute:1320,maxTransfers:0}).status,'no-planned-connection');
});
test('reject unavailable endpoints and invalid caller-selected clock', () => {
  assert.throws(()=>p.plan({fromId:'YD',toId:'YD-XL-XLC',departMinute:480}),/UNKNOWN_ENDPOINT/);
  assert.throws(()=>p.plan({fromId:'YD-HT-01',toId:'YD-XL-XLC',departMinute:-1}),/INVALID_PLANNING_QUERY/);
  assert.throws(()=>p.plan({fromId:'YD-HT-01',toId:'YD-XL-XLC',departMinute:'480'}),/INVALID_PLANNING_QUERY/);
  assert.throws(()=>p.plan({fromId:'YD-HT-01',toId:'YD-XL-XLC',departMinute:480,maxTransfers:30}),/INVALID_PLANNING_QUERY/);
});
test('all ordered city pairs at 08:00 and 22:00 have feasible monotone itineraries', () => {
  let tested=0;
  for (const departMinute of [480,1320]) for (const a of p.cities) for (const b of p.cities) {
    if (a.id===b.id) continue;
    const j=p.plan({fromId:a.id,toId:b.id,departMinute});
    assert.equal(j.status,'planned',a.id+' '+b.id+' '+departMinute);
    assert.equal(j.legs[0].fromCityId,a.id);
    assert.equal(j.legs.at(-1).toCityId,b.id);
    assert.ok(j.legs[0].departureMinute>=departMinute);
    for (const [i,v] of j.legs.entries()) {
      assert.ok(v.departureMinute<v.arrivalMinute);
      if (i) {
        assert.equal(j.legs[i-1].toCityId,v.fromCityId);
        assert.ok(v.departureMinute-j.legs[i-1].arrivalMinute>=12);
      }
    }
    tested++;
  }
  assert.equal(tested,7812);
});

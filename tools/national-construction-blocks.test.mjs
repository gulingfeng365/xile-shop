import assert from 'node:assert/strict';
import test from 'node:test';
import {gunzipSync} from 'node:zlib';
import snapshot from './national-snapshot.mjs';
import {streetPack} from './national-street-pack.mjs';
import {constructionDemand} from '../development/society/national-life/construction-demand.js';
import {buildingCount,buildingPlan,locateUnit} from '../development/society/national-life/construction-blocks.js';

function inspect(site,levels) {
  const [a,b,c]=site.bySize;
  const expected=Math.ceil(a/2)+site.units-a;
  const buildings=buildingCount(site,levels);
  assert.equal(buildings,Math.ceil(expected/levels));
  let units=0,floors=0,beds=0;
  for(let i=0;i<buildings;i++) {
    const plan=buildingPlan(site,levels,i);
    assert.equal(plan.first,units);
    assert.equal(plan.levels,Math.min(expected-floors,levels));
    assert.equal(plan.floors.length,plan.levels);
    let number=0;
    for(const row of plan.floors) {
      floors++;
      number++;
      const dual=units+1<a;
      if (row.floor!==number || row.first!==units || row.slots!==(dual ? 2 : 1))
        assert.fail('Invalid floor layout at '+site.settlementId+' '+units);
      for(let slot=1;slot<=row.slots;slot++) {
        const size=units<a ? 1 : units<a+b ? 2 : units<a+b+c ? 3 : 4;
        const capacity=dual ? 1 : Math.max(2,size);
        const u=locateUnit(site,levels,units);
        if (row.targetSize!==size || row.beds!==capacity ||
            u.buildingIndex!==i || u.floor!==number || u.slot!==slot ||
            u.beds!==capacity || u.targetSize!==size)
          assert.fail('Unit mismatch at '+site.settlementId+' '+units);
        beds+=capacity;
        units++;
      }
    }
    assert.equal(units-plan.first,plan.units);
  }
  assert.equal(units,site.units);
  assert.equal(floors,expected);
  assert.equal(beds,site.bySize.reduce((n,v,i)=>n+(i+1)*v,0)+a%2);
  assert.equal(locateUnit(site,levels,units),null);
  assert.equal(buildingPlan(site,levels,buildings),null);
  return {buildings,units,beds,floors};
}

test('Empty sites, paired and odd studios, floor transitions, invalid ordinals and maxima',()=>{
  for(const bySize of [[0,0,0,0],[1,0,0,0],[2,0,0,0],[3,2,1,3],[0,0,0,1],[71,5,19,18]]) {
    const site=Object.freeze({bySize:Object.freeze(bySize),units:bySize.reduce((n,v)=>n+v)});
    for(let levels=1;levels<=25;levels++) inspect(site,levels);
    for(const invalid of [-1,0.5,NaN,Infinity,'1',null]) {
      assert.equal(locateUnit(site,3,invalid),null);
      assert.equal(buildingPlan(site,3,invalid),null);
      assert.throws(()=>buildingCount(site,invalid),RangeError);
    }
    assert.throws(()=>buildingCount(site,0),RangeError);
    assert.throws(()=>buildingCount({...site,units:site.units+1},3),RangeError);
  }
});

test('Every unit across all cities round-trips to its building, floor and slot',()=>{
  const geo=streetPack(snapshot,(import.meta.main&&!process.execArgv.includes('--test')?process.argv[2]:null)??'development/society/national-life/index');
  const totals={buildings:0,units:0,beds:0,floors:0};
  const limits=new Set();
  let n=0;
  for(const c of snapshot.cities) {
    const {mix,rural}=geo.streets[c.city];
    const ruralRows=JSON.parse(gunzipSync(Buffer.from(rural.rows,'base64')));
    const demand=constructionDemand(c,mix,ruralRows);
    const start=totals.units;
    for(const row of demand.rows) for(const site of row.sites) {
      const levels=row.locality==='urban' ? 6+n%20 : 3;
      limits.add(levels);
      const counts=inspect(site,levels);
      for(const key of Object.keys(totals)) totals[key]+=counts[key];
      n++;
    }
    assert.equal(totals.units-start,demand.units);
  }
  assert.equal(snapshot.cities.length,63);
  assert.equal(limits.size,21);
  assert.equal(n,17943);
  assert.equal(totals.units,8154066);
  console.log({sites:n,...totals});
});

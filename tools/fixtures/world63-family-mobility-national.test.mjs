import test from 'node:test';
import assert from 'node:assert/strict';
import {checkIndex,projectNational} from '../world63-family-mobility-national.mjs';
import {populationIndexInfo} from '../../development/society/world63-pop-generated-index.mjs';
import {GROUPS} from '../../development/society/world63-c38-income-distribution.mjs';
import proof from '../../development/society/world63-c38-income-projection-proof.json' with {type:'json'};
import {calibrateDemand} from '../world63-family-mobility-reference-calibrate.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' / '+b);
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
test('296 districts and 63 cities sum to the original C38 six groups and dealer projection',()=>{
 const r=projectNational(),ref=calibrateDemand(proof);
 assert.equal(r.registered,null);
 assert.equal(r.mapVehicles,null);
 assert.equal(r.writes,0);
 assert.equal(r.districts.length,296);
 assert.equal(r.cities.length,63);
 assert.deepEqual(r.groups.map(g=>g.group),GROUPS);
 const check=v=>{
  near(v.zero+v.one+v.multiple,v.households);
  near(v.one+2*v.multiple,v.vehiclesAtTwo);
  assert.ok(v.multiple<=v.multi);
  assert.equal(v.single+v.multi,v.households);
 };
 for(const d of r.districts){
  check(d.total);
  for(const area of [d.urban,d.rural]){
   check(area.total);
   area.groups.forEach(check);
   for(const k of Object.keys(r.national))near(sum(area.groups,k),area.total[k]);
  }
 }
 for(const c of r.cities){
  check(c.total);
  const rows=r.districts.filter(d=>d.city===c.city);
  for(const k of Object.keys(r.national))near(sum(rows.map(d=>d.total),k),c.total[k]);
 }
 for(const k of Object.keys(r.national)){
  near(sum(r.groups,k),r.national[k]);
  near(sum(r.cities.map(c=>c.total),k),r.national[k]);
 }
 for(const [i,g] of r.groups.entries())assert.equal(g.households,proof.validation.national.groups[i].households);
 for(const area of ['urban','rural']){
  const expected=ref.offset[area].reference;
  const rows=r.cities.map(c=>c[area]);
  for(const k of ['zero','one','households','people'])near(sum(rows,k),expected[k]);
  near(sum(rows,'multiple'),expected.twoOrMore);
 }
 near(r.national.vehiclesAtTwo,ref.scenarioExpected);
});
test('every original first-wave ordinal resolves in its source district',()=>{
 const v=checkIndex(true);
 assert.equal(v.people,600000);assert.equal(v.partitions,1322);
 assert.equal(v.initialized,null);
 for(const d of populationIndexInfo().districts)assert.ok(v.byDistrict[d.district]>0);
});

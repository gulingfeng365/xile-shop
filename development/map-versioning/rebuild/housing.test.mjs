import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readIncomeAggregate} from '../../society/world63-c38-income-read-runtime.mjs';
import {housingDemand} from './housing-quotas.mjs';
import {planHousing} from './housing.mjs';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const districts=JSON.parse(read('../../../design/world/regions.json')).filter(r=>r.tier==='district');
const places=Object.groupBy(JSON.parse(read('../../../design/world/settlements.json')),s=>s.districtId);
const income=await readIncomeAggregate(read('../../society/world63-c38-income-projection.json.gz.b64'));
const quota=JSON.parse(gunzipSync(Buffer.from(
  read('../../society/residential-registration/evidence/urban-quota-plan.json.gz.b64'),'base64')));
const districtInput=district=>({district,settlements:places[district.id],
  income:income.districts.find(i=>i.district===district.id),housing:[]});
const total=xs=>xs.reduce((a,b)=>a+b,0);
const people=counts=>total(counts.map((n,i)=>n*(i+1)));

test('all 296 districts reconcile 6 income groups, whole family sizes, population and design capacity',()=>{
  const sums={households:0,people:0,urban:0,rural:0,settlements:0,units:0};
  const types=new Set();
  assert.equal(districts.length,296);
  assert.equal(new Set(districts.map(r=>r.cityId)).size,63);
  assert.equal(new Set(districts.map(r=>r.stateId)).size,12);
  for (const district of districts) {
    const input=districtInput(district), q=quota.districts.find(r=>r.district===district.id);
    const {places:planned}=housingDemand(input);
    for (const c of q.classes) {
      const matching=planned.filter(p=>p.settlement.kind===c.kind);
      const actual=[0,1,2,3].map(i=>total(matching.map(p=>p.bySize[i])));
      assert.deepEqual(actual,c.bySize);
    }
    const {runs,summary}=planHousing(input);
    sums.settlements+=planned.length;
    sums.households+=summary.households;
    sums.people+=summary.people;
    sums.units+=summary.units;
    assert.equal(summary.units,summary.targetUnits);
    assert.equal(summary.units,summary.addedUnits);
    assert.equal(summary.byType.detached+summary.byType.lowrise+summary.byType.midrise+
      summary.byType.tower,summary.buildings);
    assert.equal(summary.people,district.population);
    assert.ok(summary.bedPlaces>=district.population);
    for (const area of ['urban','rural']) {
      const actual=summary.byIncomeAndSize[area],expected=input.income[area];
      assert.equal(actual.length,6);
      for (const [grade,bins] of actual.entries()) {
        const group=expected.groups[grade];
        assert.equal(bins[0],group.singleHouseholds??0);
        assert.equal(total(bins),group.households);
        assert.equal(people(bins),group.people);
        sums[area]+=people(bins);
      }
    }
    const byPlace=Object.groupBy(runs,r=>r.settlementId);
    assert.equal(Object.keys(byPlace).length,planned.length);
    for (const {settlement,bySize,households,mix} of planned) {
      assert.equal(people(bySize),settlement.population);
      const target=Math.ceil(100*households/Math.round(settlement.occupancy*100));
      const byProfile=new Map();
      for (const {count,spec} of byPlace[settlement.id]) {
        assert.ok(Number.isInteger(count) && count>0 && spec.people>=spec.householdSize*spec.units);
        const key=spec.grade*4+spec.householdSize;
        byProfile.set(key,(byProfile.get(key)??0)+spec.units*count);
        types.add(spec.type);
      }
      assert.equal(total([...byProfile.values()]),target);
      for (const g of mix)
        assert.equal(byProfile.get(g.grade*4+g.householdSize),g.remaining);
    }
  }
  assert.deepEqual(sums,{people:25000000,households:13227834,urban:19289129,rural:5710871,
    settlements:18138,units:14274231});
  assert.deepEqual([...types].sort(),['detached','lowrise','midrise','tower']);
});

test('rebuild is repeatable, debits old stock once and preserves rural excess and unnumbered home',()=>{
  const first=districtInput(districts[0]);
  const village=first.settlements.filter(s=>s.kind==='village').sort((a,b)=>a.population-b.population)[0];
  const desired=housingDemand(first).places.find(p=>p.settlement.id===village.id).targetUnits;
  const base={district:first.district.id,point:village.center.map(n=>n*24000),
    use:'residential',levels:2,dwellingFloors:[1,2],rural:true,ruralSettlement:village.id};
  const homes=Array.from({length:desired+3},(_,i)=>({...base,id:'villa-'+i,keys:['villa-'+i+'#101'],sleepingCapacity:6}));
  const start={...base,id:'home',keys:[],point:first.district.center.map(n=>n*24000),
    core:true,levels:1,dwellingFloors:[1],rural:false,ruralSettlement:null};
  first.housing=[...homes,start,{...start,id:'mapped',core:false,levels:2,dwellingFloors:[1,2]}];
  const plan=planHousing(first), {summary,runs}=plan;
  assert.deepEqual(planHousing({...first,housing:first.housing.toReversed(),settlements:first.settlements.toReversed()}),plan);
  assert.equal(summary.retainedSurplus,3);
  assert.equal(summary.units,summary.targetUnits+3);
  assert.equal(summary.legacyNumbers,homes.length);
  assert.equal(summary.unnumberedHomes,1);
  assert.equal(summary.mapOnlyBuildings,1);
  assert.equal(summary.addedUnits+homes.length+1,summary.units);
  assert.equal(runs.filter(r=>r.legacy).length,first.housing.length);
  for (const r of runs.filter(q=>q.settlementId===village.id)) {
    assert.equal(r.count,1);
    assert.equal(r.spec.people,6);
    assert.equal(r.spec.units,1);
    assert.equal(r.legacy.id+'#'+housingSlots(r.spec,1)[0].room,r.legacy.keys[0]);
    assert.equal(housingSlots(r.spec,2).length,0);
  }
  const core=runs.find(r=>r.legacy?.core);
  assert.equal(housingSlots(core.spec,1)[0].room,null);
});

test('reject mismatched geography, source doors, household counts or income margins',()=>{
  const input=districtInput(districts[0]);
  const old={id:'h',point:[1,1],use:'residential',district:input.district.id,keys:['h#101'],
    levels:1,dwellingFloors:[1],rural:false};
  assert.throws(()=>planHousing({...input,housing:[old,old]}),/source/);
  assert.throws(()=>planHousing({...input,housing:[{...old,settlementId:'foreign'}]}),/settlement/);
  assert.throws(()=>planHousing({...input,settlements:input.settlements.slice(1)}),/district/);
  const changed=structuredClone(input.income);
  changed.urban.groups[0].people++;
  assert.throws(()=>planHousing({...input,income:changed}),/income/);
  assert.throws(()=>planHousing({...input,income:{...input.income,district:'wrong'}}),/district/);
});

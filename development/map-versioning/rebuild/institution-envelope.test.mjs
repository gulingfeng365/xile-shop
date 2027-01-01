import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {serviceShell,serviceFloor,institutionalEnvelopeVersion} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureServiceRoomAccess} from '../../../site/city2d-rebuild-floor.js';
import {verifySpec} from '../../../site/city2d-map-contract.js';

// These are exact official v1 signed public map geometry bytes. No browser,
// game runtime, identity, session or database is launched/read by this test.
const raw=readFileSync(new URL('./rail-map/districts/YD-XL-XLC-YX.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7');
const shard=JSON.parse(raw);
const sample=id=>shard.specs[shard.legacy.find(row=>row[0]===id)[1]];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
function measure(spec){
  const total={grossM2:0,usableM2:0,freeM2:0,walkableM2:0},rooms=[],capacity={...spec.capacity,amount:0};
  let workstations=0;
  for(let level=1;level<=spec.levels;level++){
    const plan=serviceFloor(spec,level);
    const areas=measureFloor(spec,plan);
    for(const k in total)total[k]+=areas[k];
    const start=level===1?plan.entry:plan.core;
    assert.ok(floorClear(spec,plan,start),'entry/landing must be clear');
    for(const r of plan.rooms){
      assert.ok(floorClear(spec,plan,r.door),'room door must be clear');
      rooms.push([r.id,r.kind]);
      capacity.amount+=r.capacity??0;
      if(['production','handling','counter'].includes(r.kind))workstations+=r.capacity??0;
    }
    workstations+=plan.fixtures.filter(f=>f.kind==='workstation').length;
    assert.ok(measureServiceRoomAccess(spec,level).every(r=>r.reachable),'native route must reach every door');
    const center=[spec.frontage/2,spec.depth/2];
    assert.ok(floorClear(spec,plan,center),'corridor must be clear');
  }
  capacity.label=capacity.unit==='beds'?'病床':capacity.unit==='visitor-places'?'顾客位':'候机座位';
  return {spec:{...spec,...total,capacity,beds:capacity.unit==='beds'?capacity.amount:null,workstations:workstations||null,operatingCapacity:null},rooms};
}
function shell(spec,version){
  return serviceShell(spec.type,{use:spec.use,levels:spec.levels,programLevels:spec.programLevels,
    cityHall:spec.cityHall,...(version===undefined?{}:{institutionalEnvelope:version})});
}
for(const [id,oldDims,newDims,gross,capacity] of [
 ['plot-ginkgo-008',[1348,476],[1964,860],26391.25,252],
 ['road-965959729',[1276,596],[2436,1076],18202.333333333332,660]
]){
 test(id+' retains exact old floor measurements and provides enlarged genuine geometry',()=>{
   const old=sample(id),before=measure(shell(old)),after=measure(shell(old,institutionalEnvelopeVersion));
   assert.deepEqual([before.spec.frontage,before.spec.depth],oldDims);
   for(const k of ['grossM2','usableM2','freeM2','walkableM2'])close(before.spec[k],old[k]);
   assert.deepEqual([after.spec.frontage,after.spec.depth],newDims);
   close(after.spec.grossM2,gross);
   assert.ok(after.spec.usableM2>before.spec.usableM2);
   assert.ok(after.spec.walkableM2>before.spec.walkableM2);
   assert.equal(after.spec.capacity.amount,capacity);
   assert.equal(before.spec.capacity.amount,capacity);
   assert.equal(after.spec.workstations,before.spec.workstations);
   assert.deepEqual(after.rooms,before.rooms);
   assert.equal(verifySpec(after.spec),after.spec);
   assert.throws(()=>verifySpec({...old,institutionalEnvelope:institutionalEnvelopeVersion}));
   assert.throws(()=>verifySpec({...after.spec,institutionalEnvelope:'future-unsupported'}));
   assert.throws(()=>verifySpec({...after.spec,use:'office'}));
   for(const k of ['grossM2','usableM2','freeM2','walkableM2'])assert.throws(()=>verifySpec({...after.spec,[k]:after.spec[k]-1}));
   assert.throws(()=>verifySpec({...after.spec,capacity:{...after.spec.capacity,amount:999999}}));
   assert.throws(()=>verifySpec({...after.spec,capacity:{...after.spec.capacity,unit:'guest-beds'}}));
   assert.throws(()=>verifySpec({...after.spec,capacity:{...after.spec.capacity,label:'wrong'}}));
   assert.throws(()=>verifySpec({...after.spec,beds:999999}));
   assert.throws(()=>verifySpec({...after.spec,workstations:999999}));
   assert.throws(()=>verifySpec({...after.spec,operatingCapacity:1}));
 });
}
test('town airport lounge, name-only storefront and housing never adopt major profile',()=>{
 const lounge=sample('metro-240781815'),shop=sample('plot-ginkgo-062'),home=sample('road-965293685');
 assert.equal(lounge.cityHall,true);
 assert.equal(shop.type,'shop');
 assert.throws(()=>shell(lounge,institutionalEnvelopeVersion));
 assert.throws(()=>shell(shop,institutionalEnvelopeVersion));
 assert.throws(()=>verifySpec({...home,institutionalEnvelope:institutionalEnvelopeVersion}));
 for(const old of [lounge,shop]){
   const measured=measure(shell(old));
   for(const k of ['grossM2','usableM2','freeM2','walkableM2'])close(measured.spec[k],old[k]);
   assert.equal(verifySpec(old),old);
 }
});

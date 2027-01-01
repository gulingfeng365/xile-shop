import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metre,pixelsPerKm} from '../../../site/city2d-grid.js';
import {industries,address} from '../../../site/city2d-jobs.js';
import {schools} from '../../../site/city2d-schools.js';
import {post} from '../../../site/city2d-service.js';
import {sunnyMallId} from '../../../site/city2d-enterprise.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {verifySpec} from '../../../site/city2d-map-contract.js';
import {collectSources} from './sources.mjs';
import {serviceFloor,serviceTypes} from '../../../site/city2d-rebuild-services.js';
import {planningFunctionalPolicies} from '../xl-map-02-e-functional-capacity-policy.mjs';
import {designService,planServices,serviceType} from './services.mjs';

const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name+'.json',import.meta.url)));
const districts=read('regions').filter(d=>d.tier==='district');
const settlements=new Map(districts.map(d=>[d.id,[]]));
for (const s of read('settlements')) settlements.get(s.districtId).push(s);

const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,label+' '+a+' vs '+b);
const overlap=([x,y,w,h],[a,b,c,d])=>x<a+c && a<x+w && y<b+d && b<y+h;
const solids=f=>[...f.walls,...f.fixtures.map(x=>x.rect)];

// Decompose the exact area at obstacle edges. Count only the connected
// component containing the entry. A corner contact cannot open a route.
function reachableArea(spec, floor) {
  const r=8,maxX=spec.frontage-r,maxY=spec.depth-r;
  const xs=new Set([r,maxX]),ys=new Set([r,maxY]);
  const boxes=solids(floor).map(([x,y,w,h])=>{
    const a=Math.max(r,x-r),b=Math.max(r,y-r);
    const c=Math.min(maxX,x+w+r),d=Math.min(maxY,y+h+r);
    xs.add(a).add(c); ys.add(b).add(d);
    return [a,b,c,d];
  });
  const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b);
  const nx=X.length-1,ny=Y.length-1;
  const mark=new Uint8Array(nx*ny);
  for (const [a,b,c,d] of boxes) {
    const x0=X.indexOf(a),x1=X.indexOf(c),y1=Y.indexOf(d);
    for (let j=Y.indexOf(b);j<y1;j++) mark.fill(1,j*nx+x0,j*nx+x1);
  }
  const at=([x,y])=>(Y.findIndex(v=>v>y)-1)*nx+X.findIndex(v=>v>x)-1;
  const stack=[];
  const visit=i=>{ if (mark[i]===0) { mark[i]=2;stack.push(i); } };
  visit(at(floor.entry));
  let area=0;
  while (stack.length) {
    const i=stack.pop(),x=i%nx,y=Math.floor(i/nx);
    area+=(X[x+1]-X[x])*(Y[y+1]-Y[y]);
    if (x) visit(i-1);
    if (x+1<nx) visit(i+1);
    visit(i-nx); visit(i+nx);
  }
  const points=[floor.entry,floor.corridor,...floor.rooms.flatMap(q=>[q.door,q.point])];
  if (floor.core) points.push(floor.core);
  for (const p of points) assert.equal(mark[at(p)],2,spec.type+' unreachable '+p);
  return area/metre**2;
}

function checkPlan(spec) {
  assert.equal(spec.kind,'service');
  assert.ok(spec.label && spec.capacity.label && spec.capacity.unit);
  assert.equal(spec.operatingCapacity,null);
  assert.ok(spec.frontage<=58*metre && spec.depth<=32*metre);
  const totals={grossM2:0,usableM2:0,freeM2:0,walkableM2:0};
  let amount=0,core;
  const ids=new Set();
  for (let level=1;level<=spec.levels;level++) {
    const floor=serviceFloor(spec,level),label=spec.type+' floor '+level;
    const obstacles=solids(floor);
    for (let i=0;i<obstacles.length;i++) for (let j=0;j<i;j++)
      if (overlap(obstacles[i],obstacles[j])) assert.fail(label+' overlapping obstacles '+i+','+j);
    assert.equal(floor.entry[0],spec.frontage/2);
    assert.equal(Boolean(floor.core),spec.levels>1);
    if (level===1) {
      core=floor.core;
      assert.ok(obstacles.every(rect=>!overlap(rect,[floor.entry[0]-8,floor.entry[1]-8,16,32])));
    } else assert.deepEqual(floor.core,core);
    const areas=measureFloor(spec,floor);
    for (const k of Object.keys(totals)) totals[k]+=areas[k];
    close(reachableArea(spec,floor),areas.walkableM2,label+' disconnected area');
    for (const q of floor.rooms) {
      assert.ok(q.id && q.kind && q.label && !ids.has(q.id),label+' room '+q.kind);
      ids.add(q.id);
      amount+=q.capacity??0;
      const [x,y,w,h]=q.rect;
      for (const f of floor.fixtures.filter(f=>f.room===q.id)) {
        const [a,b,c,d]=f.rect;
        assert.ok(a>=x && b>=y && a+c<=x+w && b+d<=y+h);
      }
    }
  }
  for (const k of Object.keys(totals)) close(totals[k],spec[k],spec.type+' '+k);
  assert.ok(spec.usableM2>0 && spec.usableM2<spec.grossM2);
  assert.ok(spec.walkableM2>0 && spec.walkableM2<spec.freeM2 && spec.freeM2<spec.grossM2);
  assert.equal(amount,spec.capacity.amount);
  assert.ok(Number.isSafeInteger(amount) && amount>0);
}

test('every layout has a ground entrance, accessible vertical core and no isolated free area',()=>{
  assert.equal(metre,24);
  for (const type of serviceTypes) {
    const base=designService(type);
    checkPlan(base);
    checkPlan(designService(type,{levels:base.levels+1}));
  }
  for (const [type,programLevels] of [['manufacturing-workshop',3],
    ['hospital-outpatient-and-ward',10],['multi-tenant-shopping-centre',6],['office',12]])
    checkPlan(designService(type,{programLevels}));
});

test('room area and placed equipment support the selected functional capacities',()=>{
  const policies=planningFunctionalPolicies();
  const rules=[
    ['primary-school','classroom','classroom','desk-chair'],
    ['university','seminar','seminar','desk-chair'],
    ['masters-institute','graduate','graduate-seminar','desk-chair'],
    ['doctoral-research-institute','research','research-seminar','desk-chair'],
    ['hospital-outpatient-and-ward','ward','patient-room','patient-bed'],
    ['manufacturing-workshop','production','production','equipment'],
    ['freight-logistics-terminal','handling','freight-handling','equipment'],
    ['office','office','workstations','workstation'],
    ['multi-tenant-shopping-centre','tenant','tenant-sales-A','shelf'],
    ['clinic','consult','consulting-examination','exam-couch'],
    ['terminal','lounge','waiting','seat'],
    ['airport','lounge','waiting','seat']
  ];
  for (const [type,kind,policyRoom,fixture] of rules) {
    const policy=policies.find(p=>p.programme===type && p.roomUse===policyRoom);
    const spec=designService(type);
    let matches=0;
    for (let level=1;level<=spec.levels;level++) {
      const floor=serviceFloor(spec,level);
      for (const room of floor.rooms.filter(r=>r.kind===kind)) {
        const area=room.rect[2]*room.rect[3]/metre**2;
        const fixtures=floor.fixtures.filter(f=>f.room===room.id && f.kind===fixture);
        assert.ok(fixtures.length);
        const quantity=kind==='consult' ? room.capacity/30 : room.capacity;
        if (kind!=='tenant') assert.equal(quantity,fixtures.length);
        assert.ok(quantity<=policy.maxUnitsPerRoom && area>=quantity*policy.minimumAreaM2PerUnit);
        matches++;
      }
    }
    assert.ok(matches>0);
  }
  assert.equal(designService('school').capacity.amount,850);
  assert.equal(designService('clinic').capacity.amount,60);
  assert.equal(designService('hospital-outpatient-and-ward',{programLevels:5}).beds,108);
  assert.equal(designService('manufacturing-workshop',{programLevels:3}).capacity.amount,96);
  assert.equal(designService('multi-tenant-shopping-centre',{programLevels:4}).capacity.amount,660);
  assert.equal(designService('terminal',{levels:18}).capacity.amount,designService('terminal').capacity.amount);
  assert.equal(designService('shop').beds,null);
});

test('296 district inventories preserve each old door once and meet independent demand',async t=>{
  const sources=await collectSources();
  assert.equal(districts.length,296);
  const stock=new Map(sources.districts.map(d=>[d.id,d.services]));
  const seen=new Map(),templates=new Set();
  let total=0,target=0,credited=0,additions=0;
  for (const district of districts) {
    const services=stock.get(district.id);
    const input={district,settlements:settlements.get(district.id),services};
    const {runs,summary:s}=planServices(input);
    const places=new Set(input.settlements.map(p=>p.id));
    const original=new Map(services.map(r=>[r.id,r]));
    for (const {spec,count,legacy,settlementId} of runs) {
      templates.add(spec);
      assert.ok(places.has(settlementId) && Number.isInteger(count) && count>0);
      if (!legacy) continue;
      assert.equal(count,1);
      assert.equal(original.get(legacy.id),legacy);
      assert.ok(!seen.has(legacy.id));
      seen.set(legacy.id,spec.type);
      assert.equal(spec.use,legacy.use);
      if (legacy.settlementId) assert.equal(settlementId,legacy.settlementId);
      assert.ok(spec.levels>=legacy.levels && spec.levels>=legacy.accessibleLevels);
    }
    const sum=f=>runs.reduce((n,r)=>n+r.count*f(r.spec),0);
    assert.equal(sum(()=>1),s.buildings);
    assert.equal(s.targetBuildings,district.buildings-district.residentialBuildings+
      district.sharedSchools+district.sharedClinics);
    assert.equal(s.buildings,s.targetBuildings+services.length-s.creditedBuildings+s.capacityAdditions);
    assert.equal(s.addedBuildings,s.buildings-services.length);
    assert.ok(s.schoolSeats>=district.schoolSeats && s.schoolSeats>=district.pupilDemand);
    assert.ok(s.clinicVisitsDay>=district.clinicVisitsDay && s.clinicVisitsDay>=district.clinicDemand);
    assert.ok(s.factoryStations*s.manufacturingShifts>=s.manufacturingSlots);
    assert.ok(s.hospitalBeds>=s.bedDemand && s.officeWorkstations>=s.officeDemand);
    assert.ok(s.mallCustomerPlaces>=s.mallDemand);
    for (const key of ['grossM2','usableM2','freeM2','walkableM2']) close(sum(x=>x[key]),s[key],key);
    total+=s.buildings;target+=s.targetBuildings;credited+=s.creditedBuildings;additions+=s.capacityAdditions;
  }
  for (const template of templates) verifySpec(template);
  assert.equal(target,114942);
  assert.equal(seen.size,sources.summary.services);
  assert.equal(seen.size,19795);
  for (const school of schools) assert.equal(seen.get(school.id),[
    'primary-school','lower-secondary-school','upper-secondary-school','university',
    'masters-institute','doctoral-research-institute'][school.stage]);
  for (let city=0;city<63;city++) {
    for (const [sector] of industries.entries()) assert.ok(seen.has(address(city,sector).id));
    assert.equal(seen.get(address(city,7).id),'manufacturing-workshop');
    assert.equal(seen.get(address(city,4).id),'hospital-outpatient-and-ward');
    assert.equal(seen.get(post(city,2).id),'fire-rescue-public-service');
  }
  assert.equal(seen.get(sunnyMallId),'multi-tenant-shopping-centre');
  t.diagnostic(JSON.stringify({total,target,legacy:seen.size,credited,additions,templates:templates.size}));
});

test('ambiguous names grant no registry type, duplicates and cross-district claims fail',()=>{
  const district=districts[0],rows=settlements.get(district.id);
  const site=rows[0];
  const s={id:'generic',name:'医院大学制造厂商场',district:district.id,point:site.center.map(v=>v*pixelsPerKm),
    use:'retail',levels:1,accessibleLevels:2};
  const plan=services=>planServices({district,settlements:rows,services});
  assert.equal(serviceType(s),'shop');
  assert.throws(()=>serviceType({...s,schoolIndex:0,schoolStage:0}));
  assert.throws(()=>plan([s,s]));
  assert.throws(()=>plan([{...s,district:districts[1].id}]));
  assert.throws(()=>plan([{...s,settlementId:districts[1].serviceHub}]));
  assert.throws(()=>planServices({district,settlements:rows.slice(1)}));
  assert.throws(()=>designService('guess'));
  const spec=designService('clinic');
  assert.throws(()=>serviceFloor(spec,0));
  assert.throws(()=>serviceFloor(spec,2));
  assert.throws(()=>serviceFloor({...spec,depth:spec.depth+1},1));
  assert.deepEqual(plan([s]),planServices({district,settlements:rows.toReversed(),services:[s]}));
});

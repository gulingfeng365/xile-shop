import test from 'node:test';
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {housingDesign,towerSlots,legacyProfile} from './housing-design.mjs';

const overlap=([x,y,w,h],[u,v,a,b])=>x<u+a && u<x+w && y<v+b && v<y+h;
const inside=([x,y],[a,b,w,h])=>x>=a && x<=a+w && y>=b && y<=b+h;
function near(x,y) { assert.ok(Math.abs(x-y)<1e-7,x+' ≠ '+y); }

// Independent exact rectilinear flood: split at every collision edge instead
// of sampling a grid that could miss a wall or skip a 32-unit doorway.
function inspectWalkable(spec,plan) {
  const r=8, right=spec.frontage-r, bottom=spec.depth-r;
  const obstacles=[...plan.walls,...plan.fixtures.map(f=>f.rect)];
  for (const [i,b] of obstacles.entries())
    assert.ok(!obstacles.slice(0,i).some(a=>overlap(a,b)), 'solid overlap '+b);
  const expanded=obstacles.map(([x,y,w,h])=>[x-r,y-r,w+2*r,h+2*r]);
  const axis=(i,end)=>[...new Set([r,end,...expanded.flatMap(b=>[b[i],b[i]+b[i+2]])])]
    .filter(n=>n>=r && n<=end).sort((a,b)=>a-b);
  const xs=axis(0,right), ys=axis(1,bottom), width=xs.length-1;
  const tiles=new Uint8Array(width*(ys.length-1));
  for (const [x,y,w,h] of expanded) {
    const a=xs.indexOf(Math.max(r,x)), b=xs.indexOf(Math.min(right,x+w));
    const c=ys.indexOf(Math.max(r,y)),d=ys.indexOf(Math.min(bottom,y+h));
    for (let j=c;j<d;j++) tiles.fill(1,j*width+a,j*width+b);
  }
  function index([x,y]) {
    assert.ok(x>r && x<right && y>r && y<bottom && !expanded.some(b=>inside([x,y],b)),
      'obstructed point '+[x,y]);
    return (ys.findIndex(n=>n>y)-1)*width+xs.findIndex(n=>n>x)-1;
  }
  const queue=[index(plan.entry)];
  tiles[queue[0]]=2;
  const visit=k=>{if(tiles[k]===0){tiles[k]=2;queue.push(k);}};
  let area=0;
  for (let i=0;i<queue.length;i++) {
    const k=queue[i], x=k%width,y=Math.floor(k/width);
    area+=(xs[x+1]-xs[x])*(ys[y+1]-ys[y]);
    if (x>0) visit(k-1);
    if (x<width-1) visit(k+1);
    visit(k-width);
    visit(k+width);
  }
  near(area/metre**2,plan.walkableM2);
  const targets=[plan.core,plan.auxCore,...plan.rooms.map(q=>q.point),...plan.units.map(u=>u.entry)];
  for (const point of targets.filter(Boolean)) assert.equal(tiles[index(point)],2,'unreachable '+point);
  for (const room of plan.rooms) assert.ok(inside(room.point,room.rect));
  for (const {kind,rect:[a,b,w,h]} of plan.fixtures) {
    // Some nonzero reachable floor surface must be within a metre of each
    // piece of furniture, bed and stair, with the full collision radius.
    assert.ok(queue.some(k=>{
      const x=k%width,y=Math.floor(k/width);
      const dx=Math.max(0,a-xs[x+1],xs[x]-a-w),dy=Math.max(0,b-ys[y+1],ys[y]-b-h);
      return dx*dx+dy*dy<metre**2;
    }),'unreachable '+kind);
  }
}

function inspectBuilding(spec) {
  let units=0, beds=0;
  const sum={grossM2:0,usableM2:0,freeM2:0,walkableM2:0};
  const seen=new Set();
  const ground=housingFloor(spec,1);
  for (let level=1;level<=spec.levels;level++) {
    const plan=housingFloor(spec,level);
    const mask=spec.slotMasks?.[level-1]??(1<<spec.perFloor)-1;
    const shape=level===1?'ground':mask;
    if (!seen.has(shape)) inspectWalkable(spec,plan);
    seen.add(shape);
    assert.deepEqual(plan.core,ground.core);
    assert.deepEqual(plan.auxCore,ground.auxCore);
    assert.equal(!!plan.core,spec.levels>1);
    assert.equal(!!plan.auxCore,spec.type==='tower');
    assert.equal(plan.fixtures.some(f=>f.kind==='lift'),spec.levels>=5);
    const slots=housingSlots(spec,level);
    for (const {room,slot} of slots) {
      assert.ok(plan.units.some(u=>u.room===room && u.slot===slot));
      assert.ok(plan.rooms.some(r=>r.unit===room && r.slot===slot));
      if (spec.type!=='detached') {
        near(plan.rooms.filter(r=>r.slot===slot).reduce((a,r)=>a+r.rect[2]*r.rect[3],0)/metre**2,spec.unitM2);
      }
    }
    beds+=plan.fixtures.filter(f=>f.kind==='bed').length;
    units+=plan.units.length;
    for (const k of Object.keys(sum)) sum[k]+=plan[k];
  }
  assert.equal(beds,spec.people);
  assert.equal(units,spec.units);
  for (const [key,area] of Object.entries(sum)) near(area,spec[key]);
  near(spec.unitM2*units,spec.usableM2);
  near(spec.footprintM2*spec.levels,spec.grossM2);
  assert.ok(spec.walkableM2>0 && spec.walkableM2<=spec.freeM2 && spec.freeM2<=spec.grossM2);
}

test('six grades × all dwelling sizes, including 6-bed duplexes, lift and dual stairs',()=>{
  for (const [type,levels,perFloor] of [
    ['detached',1,1],['detached',2,1],['lowrise',2,2],['lowrise',3,4],
    ['midrise',4,4],['midrise',6,4],['tower',26,4]
  ]) {
    let previous=[];
    const max=type==='detached' && levels===2?6:4;
    for (let beds=1;beds<=max;beds++) {
      const areas=[];
      for(let grade=0;grade<6;grade++){
        const spec=housingDesign({type,levels,perFloor,bedsPerUnit:beds,grade,householdSize:Math.min(beds,4)});
        try { inspectBuilding(JSON.parse(JSON.stringify(spec))); }
        catch (error) { throw Error('invalid template '+JSON.stringify(spec),{cause:error}); }
        assert.ok(spec.unitM2>(areas.at(-1)??0) && spec.unitM2>(previous[grade]??0));
        areas.push(spec.unitM2);
      }
      previous=areas;
    }
  }
});

test('original tower numbers skip lobby, concierge, sky gardens and rooftop',()=>{
  for(let levels=12;levels<=36;levels++){
    const slotMasks=towerSlots(levels);
    const keys=[],dwellingFloors=[];
    for(let f=1;f<=levels;f++){
      const dwelling=f>2 && f<levels && f%4!==3;
      assert.equal(slotMasks[f-1],dwelling?15:0);
      if(!dwelling) continue;
      dwellingFloors.push(f);
      for(let slot=1;slot<=4;slot++) keys.push('old#'+f+'0'+slot);
    }
    const old=legacyProfile({id:'old',levels,keys,dwellingFloors,tower:true});
    const spec=housingDesign({...old,grade:1,householdSize:2});
    const rebuilt=slotMasks.flatMap((_,i)=>housingSlots(spec,i+1).map(x=>'old#'+x.room));
    assert.deepEqual(rebuilt,keys);
  }
});

test('a two-storey house has one home, while a two-storey four-per-floor building keeps eight',()=>{
  const old={id:'old',levels:2,keys:['old#101'],dwellingFloors:[1,2]};
  const house=housingDesign({...legacyProfile(old),grade:0,householdSize:4,bedsPerUnit:6});
  const upper=housingFloor(house,2);
  assert.equal(upper.units.length,0);
  assert.ok(upper.rooms.every(r=>r.unit==='101'));
  assert.equal(house.units,1);
  assert.equal(house.people,6);
  const eight=[1,2].flatMap(f=>[1,2,3,4].map(n=>'old#'+f+'0'+n));
  assert.equal(legacyProfile({...old,keys:eight}).units,8);
  const partial=housingDesign({...legacyProfile({...old,keys:['old#104','old#201']}),grade:0,householdSize:1});
  inspectBuilding(partial);
  assert.equal(housingSlots(partial,1)[0].room,'104');
  assert.equal(housingSlots(partial,2)[0].room,'201');
  for(const keys of [['wrong#101'],['old#201','old#201'],['old#301'],['old#105']])
    assert.throws(()=>legacyProfile({...old,keys}),/legacy/);
  assert.throws(()=>housingFloor(house,3),/level/);
  assert.throws(()=>housingFloor({...house,depth:1},1),/envelope/);
});

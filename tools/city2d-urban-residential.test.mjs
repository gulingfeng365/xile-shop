import test from 'node:test';
import assert from 'node:assert/strict';
import {residentialUnits} from '../site/city2d-residential-units.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {urbanResidentialFloor as floor, urbanResidentialInterior as interior,
        makeUrbanResidentialView as view, urbanResidentialDoorLink as link}
  from '../site/city2d-urban-residential.js';

const lot = Object.freeze({plotId:'city:12:A', use:'residential', levels:9, units:34});
const tiers = ['affordable','standard','improved','luxury'];

test('corridors match existing home IDs, including a partial last floor', () => {
  const ids = new Set(), homes = [];
  for (let n=1; n<=9; n++) {
    const hall = floor(lot,n);
    ids.add(hall.id);
    const points = new Set();
    for (const d of hall.doors) {
      assert.equal(d.floor,n);
      assert.equal(d.home,lot.plotId+'#'+d.room);
      points.add(d.x+','+d.y);
      homes.push(d.home);
    }
    assert.equal(points.size,hall.doors.length);
  }
  assert.equal(ids.size,9);
  assert.deepEqual(homes.sort(),Array.from(residentialUnits(lot),u=>u.home).sort());
  assert.equal(interior(lot,'city:12:A#903','standard'),null);
});

test('tower non-dwelling floors and rooms beyond capacity are inaccessible', () => {
  const tower = {...lot,tower:{floors:120}};
  const units = [...residentialUnits(tower)];
  for (const n of [1,2,3,7,119,120]) {
    assert.equal(floor(tower,n),null);
    assert.equal(interior(tower,lot.plotId+'#'+n+'01','standard'),null);
  }
  const last = units.at(-1);
  assert.ok(last.floor>100);
  assert.equal(floor(tower,last.floor).doors.at(-1).home,last.home);
  assert.equal(interior(tower,last.home,'luxury').id,last.home);
  for (const n of [0,-1,1.5,'4',10,NaN]) assert.equal(floor(lot,n),null);
  for (const patch of [{closed:true},{use:'office'},{units:0},{units:37}]) {
    assert.equal(floor({...lot,...patch},4),null);
    assert.equal(interior({...lot,...patch},'city:12:A#401','standard'),null);
  }
});

test('reject foreign doors, malformed addresses and unsupported tiers', () => {
  for (const home of ['city:12:B#401','401','city:12:A#0401','city:12:A#400',
                      'city:12:A#405','city:12:A#401x','city:12:A#401\n',null]) {
    assert.equal(interior(lot,home,'standard'),null);
  }
  for (const tier of ['invalid','constructor','__proto__']) {
    assert.equal(interior(lot,'city:12:A#401',tier),null);
  }
});

function checkPlan({width,height,entry,exit,rooms,walls,furniture}) {
  assert.ok(Number.isInteger(width) && width>2 && Number.isInteger(height) && height>2);
  const blocked = new Set(), seen = new Set();
  function cell(x,y) {
    assert.ok(Number.isInteger(x) && x>=0 && x<width);
    assert.ok(Number.isInteger(y) && y>=0 && y<height);
    return y*width+x;
  }
  function* cells({x,y,w,h}) {
    assert.ok(Number.isInteger(w) && w>0 && Number.isInteger(h) && h>0);
    for (let j=0;j<h;j++) for (let i=0;i<w;i++) yield cell(x+i,y+j);
  }
  for (const wall of walls) for (const p of cells(wall)) blocked.add(p);
  assert.ok(furniture.length && rooms.length);
  for (const item of furniture) for (const p of cells(item)) {
    assert.ok(!blocked.has(p),'furniture intersects another object');
    blocked.add(p);
  }
  const door = cell(exit.x,exit.y);
  const start = cell(entry.x,entry.y);
  assert.ok(!blocked.has(start));
  const queue = [start];
  seen.add(start);
  for (const p of queue) {
    const x=p%width, y=Math.floor(p/width);
    if (!x || !y || x===width-1 || y===height-1) assert.equal(p,door,'open perimeter');
    for (const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
      if (a<0 || b<0 || a>=width || b>=height) continue;
      const next=cell(a,b);
      if (blocked.has(next) || seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  assert.ok(seen.has(door),'blocked exit');
  for (const room of rooms) {
    assert.ok(room.name);
    assert.ok([...cells(room)].some(p=>seen.has(p)),room.name+' unreachable');
  }
}

for (const tier of tiers) test(tier+' rooms and exit reachable in each door slot', () => {
  for (const {home} of floor(lot,4).doors) {
    const plan=interior(lot,home,tier);
    assert.equal(plan.id,home);
    assert.equal(plan.tier,tier);
    checkPlan(plan);
  }
});

test('stable plans, four floor layouts and separate household objects', () => {
  const plans = tiers.map(t=>interior(lot,'city:12:A#401',t));
  assert.equal(new Set(plans.map(p=>JSON.stringify([p.width,p.height,p.rooms]))).size,4);
  const a=plans[1], b=interior(lot,'city:12:A#402','standard');
  assert.deepEqual(a,interior(lot,a.id,a.tier));
  assert.notEqual(a.id,b.id);
  for (const key of ['rooms','furniture','walls']) {
    assert.notEqual(a[key],b[key]);
    assert.notEqual(a[key][0],b[key][0]);
  }
  a.furniture[0].x=-1;
  assert.ok(b.furniture[0].x>=0);
  assert.ok(interior(lot,a.id,a.tier).furniture[0].x>=0);
});

test('all four facade styles retain the same door and support an explicit design', () => {
  for (const [variant,tier] of tiers.entries()) {
    const l={...lot,variant}, home=l.plotId+'#401';
    assert.equal(interior(l,home).tier,tier);
    assert.equal(interior(l,home,'standard').tier,'standard');
    assert.equal(interior(l,home).home,home);
  }
});

function walk(v,from,to) {
  const path=findFootPath(from,to,{width:840,passable:v.canWalk});
  assert.deepEqual(path.at(-1),to.slice(0,2));
  assert.ok(path.every(([x,y])=>v.canWalk(x,y)));
}

// Check all walkable positions, not only the named targets. An item with no
// clear approach or a pocket behind a bed would otherwise be easy to miss.
function checkWalkingGrid(v) {
  const pending=[v.entry], seen=new Set();
  for (const [x,y] of pending) {
    const id=y*840+x;
    if (seen.has(id) || !v.canWalk(x,y)) continue;
    seen.add(id);
    pending.push([x+10,y],[x-10,y],[x,y+10],[x,y-10]);
  }
  for (let y=0;y<560;y+=10) for (let x=0;x<840;x+=10)
    assert.equal(v.canWalk(x,y),seen.has(y*840+x));
  for (const {kind,box:[x,y,w,h]} of v.items) {
    let reachable=false;
    for (let i=x+10;i<x+w;i+=10)
      reachable ||= seen.has((y-10)*840+i) || seen.has((y+h+10)*840+i);
    for (let j=y+10;j<y+h;j+=10)
      reachable ||= seen.has(j*840+x-10) || seen.has(j*840+x+w+10);
    assert.ok(reachable,kind+' has no clear approach');
  }
}

test('actual 10px walking routes reach every room and return to the same door', () => {
  const hall=view(lot,4);
  checkWalkingGrid(hall);
  for (const tier of tiers) {
    const layouts=new Set();
    for (const door of hall.plan.doors) {
      const at=hall.stops[door.stop];
      walk(hall,hall.entry,at);
      assert.equal(hall.near(...at),door.stop);
      const v=view(lot,door.home,tier);
      checkWalkingGrid(v);
      layouts.add(JSON.stringify(v.plan.furniture));
      assert.equal(v.plan.returnTo.id,hall.plan.id);
      assert.equal(v.plan.returnTo.stop,door.stop);
      assert.equal(v.near(NaN,0),undefined);
      assert.equal(v.canWalk(-1,0),false);
      assert.equal(v.canWalk(Infinity,10),false);
      for (const [x,y,w,h] of [...v.walls,...v.items.map(item=>item.box)])
        assert.equal(v.canWalk(x+w/2,y+h/2),false);
      for (const [key,stop] of Object.entries(v.stops)) {
        walk(v,v.entry,stop);
        assert.equal(v.near(...stop),key);
        if (key!=='exit') walk(v,stop,v.stops.exit);
      }
      walk(hall,hall.stops[v.plan.returnTo.stop],hall.stops.exit);
    }
    assert.equal(layouts.size,4);
  }
  assert.equal(view(lot,10),null);
  assert.equal(view(lot,'city:12:A#903'),null);
});

test('rural and non-housing lots stay with their existing handlers', () => {
  for (const patch of [{ruralSettlement:'village'}, {ruralExistingResidential:{}},
                        {terrain:'village'}, {rural:true}, {terrain:'farmland'},
                        {terrain:'waterfront'}, {terrain:'forest'},
                        {address:{area:{village:true}}}, {residentialRegistrationPending:true},
                        {name:'河畔民宿'}, {firm:0}, {site:true}, {branch:0}, {tower:{}}]) {
    assert.equal(floor({...lot,...patch},1),null);
    assert.equal(interior({...lot,...patch},lot.plotId+'#101'),null);
  }
  const urban={...lot,terrain:'farmland',address:{area:{city:2}}};
  assert.equal(interior(urban,lot.plotId+'#101').id,lot.plotId+'#101');
});

test('legacy Windmill Plain lots without rural metadata are not city units',
     {skip:process.env.CITY_NATIONAL==='1'}, async () => {
  const {region,simulate}=await import('../site/city2d-region.js');
  const {expand}=await import('../site/city2d-roam.js');
  const {streetTop}=await import('../site/city2d-grid.js');
  const world=region(simulate(0));
  expand(world,0,()=>{});
  const tile=world.at(20*840+420,streetTop(200)+280);
  const house=tile.lots.find(l=>l.plotId==='road-2728080');
  assert.ok(tile.rural && house.use==='residential');
  assert.equal(floor(house,1),null);
  assert.equal(view(house,house.plotId+'#101'),null);
});

// CITY_NATIONAL=1 runs the rental directory. URBAN_FULL_SCAN=1 additionally
// traverses all 12x12 ward catchments, including non-listed apartment blocks.
test('current map lots retain their entire existing residential inventory',
     {skip:process.env.CITY_NATIONAL!=='1'}, async () => {
  const {region,simulate}=await import('../site/city2d-region.js');
  const {expand}=await import('../site/city2d-roam.js');
  const {streetStops}=await import('../site/city2d-geometry.js');
  const {wards,apartment}=await import('../site/city2d-atlas.js');
  const {streetTop}=await import('../site/city2d-grid.js');
  const world=region(simulate(0));
  world.at(...streetStops.home.slice(0,2)).stops=streetStops;
  expand(world,0,()=>{});
  const visited=new Set(), buildings=new Set(), cities=new Set();
  const full=process.env.URBAN_FULL_SCAN==='1';
  let units=0, floors=0, doors=0;
  function check(l) {
    let hall;
    for (const unit of residentialUnits(l)) {
      if (!hall) {
        assert.ok(!buildings.has(l.plotId),l.plotId);
        buildings.add(l.plotId);
      }
      if (hall?.floor!==unit.floor) {
        hall=floor(l,unit.floor);
        assert.ok(hall,unit.home);
        doors+=hall.doors.length;
        floors++;
      }
      const door=hall.doors.find(d=>d.home===unit.home);
      assert.ok(door,unit.home);
      const plan=interior(l,door.home);
      assert.equal(plan.id,unit.home);
      assert.equal(plan.returnTo.id,hall.id);
      assert.equal(plan.returnTo.stop,door.stop);
      units++;
    }
    return !!hall;
  }
  for (const [index,w] of wards.entries()) {
    const a=apartment(index);
    const tile=world.at(a.i*840+420,streetTop(a.j)+280);
    const listing=tile.lots.find(l=>l.plotId===a.id);
    assert.ok(listing,a.id);
    cities.add(w.city);
    if (!full) { assert.ok(check(listing)); continue; }
    for (let j=w.j-6;j<w.j+6;j++) for (let i=w.i-6;i<w.i+6;i++) {
      const t=world.at(i*840+420,streetTop(j)+280);
      if (visited.has(t.key)) continue;
      visited.add(t.key);
      for (const l of t.lots) {
        if (l.use==='residential' && !l.address?.area?.village &&
            !l.ruralSettlement && !l.ruralExistingResidential) check(l);
      }
    }
    assert.ok(buildings.has(a.id),a.id);
  }
  assert.ok(buildings.size>=wards.length && units>=buildings.size);
  assert.equal(doors,units);
  if (full) assert.ok(units>=1_000_000);
  console.log({cities:cities.size,wards:wards.length,buildings:buildings.size,floors,units});
});

test('doorway links enter and return to the exact apartment only from a reachable threshold', () => {
  for (const tier of tiers) {
    for (const n of [1,4,9]) {
      const hall=view(lot,n);
      for (const door of hall.plan.doors) {
        const at=hall.stops[door.stop].slice(0,2);
        const unit=view(lot,door.home,tier);
        const entering=link(lot,n,door.stop,at,tier);
        assert.deepEqual(entering,{from:hall.plan.id,to:door.home,floor:n,home:door.home,
          entry:unit.entry,returnStop:door.stop});
        walk(hall,hall.entry,at);
        walk(unit,entering.entry,unit.stops.exit);
        const leaving=link(lot,door.home,'exit',unit.stops.exit.slice(0,2),tier);
        assert.deepEqual(leaving,{from:door.home,to:hall.plan.id,floor:n,home:door.home,
          entry:at,returnStop:door.stop});
        assert.ok(hall.canWalk(...leaving.entry));
        assert.equal(hall.near(...leaving.entry),door.stop);
        assert.equal(link(lot,n,door.stop,hall.entry,tier),null);
        assert.equal(link(lot,n,'urban-unit-'+(n+1)+'01',at,tier),null);
        assert.equal(link(lot,n,door.stop,[0,0],tier),null);
        assert.equal(link(lot,door.home,'exit',unit.stops['urban-room-0'].slice(0,2),tier),null);
        assert.equal(link(lot,door.home.replace(lot.plotId,'foreign'),'exit',unit.stops.exit.slice(0,2),tier),null);
      }
      assert.equal(link(lot,n,'exit',hall.stops.exit.slice(0,2),tier),null);
    }
  }
  assert.equal(link(lot,9,'urban-unit-903',[100,100]),null);
  assert.equal(link(lot,4,'urban-unit-401',[NaN,100]),null);
  assert.equal(link({...lot,rural:true},4,'urban-unit-401',[100,100]),null);
});

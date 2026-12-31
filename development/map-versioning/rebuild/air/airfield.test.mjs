import test from 'node:test';
import assert from 'node:assert/strict';
import {blockKey,metre as m,pixelsPerKm,streetTop} from '../../../../site/city2d-grid.js';
import {seats} from '../../../../site/city2d-nation-data.js';
import {terminals,connections} from '../../../../site/city2d-hubs.js';
import {blocker} from '../../../../site/city2d-geometry.js';
import {onRoad,pedestrianRoadPlace} from '../../../../site/city2d-streets.js';
import {contains,overlaps} from '../../../../site/city2d-rebuild-block.js';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {expand} from '../../../../site/city2d-roam.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airways,airports,airAirport,airGate,airRoute,airDestination,nearestAirports,
  airfieldShaft,drawAirShaft} from '../../../../site/city2d-rebuild-air-airport.js';
import {airfieldPoint,airfieldFrame} from '../../../../site/city2d-rebuild-air-airfield.js';
import {tunnelCells,tunnelCoverM} from './airfield-profile.mjs';
import {testMap} from './fixture.mjs';
import {tracedCanvas} from './ui-fixture.mjs';
import {verifyAirport} from './airport.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('20 original aviation desks retain their real doors, gates and measured walks',async()=>{
  const view=await testMap(),pin=view.pin;
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  const context={view,pin,original};
  assert.equal(airports.length,20);
  const physical=terminals.filter(t=>t.mode==='航空');
  assert.equal(physical.length,airports.length);
  for(const t of physical){
    const f=airAirport('metro-'+blockKey(t.i,t.j));
    assert.equal(f.name,t.name);
    assert.equal(nearestAirports(f.point,1)[0].site,f);
    assert.ok(await verifyAirport(context,f,f.point),'unverified terminal '+t.name);
    const cityHall=await view.locate(f.id,pin);
    assert.ok(cityHall.spec.cityHall&&airGap(f.point,cityHall.point)>1.5);
    assert.equal(await verifyAirport(context,f,cityHall.point),false);
    assert.equal(await verifyAirport(context,{...f,point:cityHall.point}),false);
    assert.equal(await verifyAirport({...context,original:{at:()=>null}},f),false);
    const path=[...f.access,...f.concourse];
    for(let k=1;k<path.length;k++){
      const a=path[k-1],b=path[k],length=airGap(a,b)*m;
      for(let i=0;i<=length;i++){
        const [u,v]=a.map((x,l)=>x+(b[l]-x)*i/(length||1)-f.point[l]);
        assert.ok(!blocker(f.terminalRoom,420+u,499+v,null,true));
      }
    }
    assert.ok(contains(f.rect,...f.shaft,29));
  }
  assert.equal(airports.filter(t=>t.district!==t.fieldDistrict).length,3);
});

test('20 sealed shafts are single-tile solids, away from traffic and old stopping areas',async()=>{
  const view=await testMap();
  const world=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  for(const site of airports){
    const s=site.dock,{i,j,point:[x,y],rect}=s;
    const tile=world.at(x,y);
    assert.equal(tile.key,blockKey(i,j));
    assert.equal(airfieldShaft(i,j),s);
    assert.equal(airfieldShaft(i+1,j),null);
    assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.rect));
    assert.ok(contains([i*840,streetTop(j),840,streetTop(j+1)-streetTop(j)],x,y,37));
    assert.ok(contains(site.deck,x,y,29));
    const [a,b,w,h]=rect;
    for(const [u,v,width,height] of tile.boxes)assert.ok(!overlaps([u+tile.x,v+tile.y,width,height],rect));
    for(const row of Object.values(tile.stops))assert.ok(!overlaps(row[4],rect,23));
    for(let u=a-8;u<=a+w+8;u+=2)for(let v=b-8;v<=b+h+8;v+=2){
      assert.ok(!onRoad(tile,u,v)&&!pedestrianRoadPlace(tile,u,v));
    }
    const {ctx,state}=tracedCanvas();
    assert.equal(drawAirShaft(ctx,s),true);
    assert.equal(drawAirShaft(ctx,{...s,id:'foreign'}),false);
    assert.ok(state.words.includes('捷运井')&&state.depth===0);
  }
  assert.equal(airfieldShaft(null,1),null);
  assert.equal(airfieldShaft(1,'1'),null);
});

test('each legacy XL pair has its own connected gate and apron at both ends',()=>{
  const published=connections.filter(c=>c.mode==='航空');
  assert.equal(published.length,27);
  assert.equal(airways.length,published.length);
  for(const q of published){
    const {a,b}=airRoute(q.name);
    assert.deepEqual([airAirport(a).name,airAirport(b).name],q.path);
    assert.equal(airDestination(q.name,a),b);
    assert.equal(airDestination(q.name,b),a);
    assert.equal(airDestination(q.name,'wrong'),null);
    assert.ok(airGate(a,q.name)&&airGate(b,q.name));
  }
  assert.equal(airDestination('XL-zero',airports[0].id),null);
  for(const f of airports){
    const anchor=seats[f.city].air.map(v=>v*pixelsPerKm);
    near(anchor[1],f.center[1]);
    near(airGap(...f.axis),f.lengthM);
    assert.ok(f.lengthM>=950&&contains(f.deck,...anchor));
    for(const p of f.axis)assert.ok(contains(f.deck,...p,16*m));
    for(const gate of f.doors){
      assert.deepEqual(gate.walk[0],f.dock.point);
      assert.deepEqual(gate.walk.at(-1),gate.gate);
      assert.ok(contains(f.deck,...gate.stand,9*m));
      near(airGap(gate.gate,gate.stand),Math.hypot(9,54/m));
      near(airGap(airfieldPoint(f,...airfieldFrame(f,gate.gate)),gate.gate),0);
      for(const other of f.doors)if(gate!==other)assert.ok(airGap(gate.stand,other.stand)>=34);
    }
  }
});

test('tunnel is below all measured cells, grade and bore separation include portals',()=>{
  for(const f of airports){
    const {from,to,startM,endM,slope}=f.tunnel;
    assert.deepEqual(f.shaft,from);assert.deepEqual(f.dock.point,to);
    assert.ok(Math.abs(slope)<=.03);
    assert.ok(f.deckM>=f.fieldM+16);
    for(const {extent,groundM} of tunnelCells(from,to))for(const t of extent){
      const z=startM+t*(endM-startM);
      assert.ok(z<=groundM-tunnelCoverM+1e-6);
    }
  }
});

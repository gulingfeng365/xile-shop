import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createNationalMap} from '../../../site/city2d-map-reader.js';
import {createRebuildWorld} from '../../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {pedestrianRoadPlace,onRoad,parkingBays} from '../../../site/city2d-streets.js';
import {streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {residentialUnits} from '../../../site/city2d-residential-units.js';
import {buildingSolid} from '../../../site/city2d-perspective.js';
import {flows} from '../../../site/city2d-traffic.js';
import {metre,coreX,coreY} from '../../../site/city2d-grid.js';
import {hallId,nativeProjection} from '../../../site/city2d-rebuild-native.js';
import {originalTerminal} from '../../../site/city2d-rebuild-transit-station.js';
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {interchange,reachableGate} from '../../../site/city2d-rebuild-guide.js';

const root=process.env.REVISE_ROOT;
const live={skip:!root};
async function mount(){
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const map=await createNationalMap({read,pin,acceptCandidate:true});
  const original=expand(region(simulate(0)),0,()=>{}),streets=createRebuildWorld(map);
  const poi=new Map();
  const world=streets.install(original,(tile,add)=>{
    for(const [key,p] of Object.entries(tile.stops))if(add)poi.set(key,p);else poi.delete(key);
  });
  return {world,streets,map,poi,original};
}
test('all remote entrances use one physical street, parcel, perspective volume, platform and parking geometry',live,async()=>{
  const {world,streets,map,poi}=await mount();
  let count=0,doors=0;
  for(const ref of map.view().manifest.districts.filter(r=>r.lines?.length)){
    const district=await map.district(ref.id);
    for(const line of district.metro.lines)for(const station of line.stations){
      for(const stop of [station,...(station.exits??[])]){
        assert.ok(await streets.ensure(...stop.point));
        assert.ok(streets.ready(...stop.point));
        const tile=world.at(...stop.point),block=district.at(...stop.point);
        if(line.id.startsWith('xlt-')){
          const orig=originalTerminal(world,stop.plotId);
          assert.ok(orig);
          const key=stop.id.endsWith('-hall')?hallId(stop.plotId):stop.plotId;
          assert.deepEqual(tile.stops[key].slice(0,2),stop.point);
          assert.equal(streets.gate(stop.id).stationId,station.id);
          assert.equal(blocker('street',...stop.point,world,true),undefined);
          assert.ok(blocker('street',...stop.shaft,world,true));
          if(tile.rebuild)assert.ok(world.venues.get(key).measured.spec.cityHall);
          else assert.equal(orig.name,tile.terminal.name);
          count++;continue;
        }
        assert.ok(tile.rebuild);
        assert.equal(streets.gate(stop.id).stationId,station.id);
        if(line.id.startsWith('xlu-')){
          const hub=district.metro.city.stations.find(h=>h.id===station.hub);
          assert.deepEqual(cityEntrance(district,line.id,station.id),station);
          assert.deepEqual(poi.get(hallId(stop.plotId)).slice(0,2),stop.point);
          const near=reachableGate(streets,stop.point,stop.id);
          assert.ok(near.arrived);
          assert.equal(near.gate.lineId,line.id);
          assert.deepEqual(interchange(streets,near.gate).map(g=>g.lineId).sort(),[...hub.lines].sort());
        }else assert.deepEqual(poi.get(stop.id).slice(0,2),stop.point);
        assert.equal(blocker('street',...stop.point,world,true),undefined);
        assert.ok(blocker('street',...stop.shaft,world,true));
        const street=[streetX(block.i),streetY(block.j)];
        assert.ok(onRoad(world.at(...street),...street));
        assert.equal(pedestrianRoadPlace(world.at(...street),...street),'road');
        const inside=[streetX(block.i+1),streetY(block.j+1)];
        if(block.nx>1&&block.ny>1)assert.equal(onRoad(world.at(...inside),...inside),false);
        for(const path of [0,1,2,3,4])for(const actor of flows(tile,1000*path)){
          assert.ok(onRoad(tile,actor.x,actor.y));
          assert.equal(blocker('street',actor.x,actor.y,world,true),undefined);
        }
        for(const b of block.lots){
          // A regional stop can share its block with a new waiting hall.
          // Only the original ticket gate keeps the unprefixed transport id.
          const key=b.spec.cityHall?'hall/'+b.id:b.id;
          const t=world.at(...b.point),lot=t.lots.find(l=>l.plotId===key);
          assert.ok(lot,stop.id+' missing neighbouring lot '+key);
          assert.equal(lot.measured.id,b.id);
          assert.equal(world.venues.get(key),lot);
          assert.equal(streets.door(key),lot.measured);
          assert.deepEqual(t.stops[key].slice(0,2),b.point);
          if(b.spec.cityHall){
            const terminal=originalTerminal(world,b.id);
            assert.ok(terminal);
            assert.notDeepEqual(terminal.point,b.point);
            assert.equal(streets.door(b.id),null);
            assert.equal(t.stops[b.id],undefined);
          }
          assert.ok(streets.walk(b.point,stop.point));
          for(const r of b.bays){
            const cx=r[0]+r[2]/2,cy=r[1]+r[3]/2,owner=world.at(cx,cy);
            assert.ok(parkingBays(owner).some(bay=>bay.x+owner.x===cx&&bay.y+owner.y===cy));
            assert.ok(onRoad(owner,cx,cy));
          }
          const solid=buildingSolid(t,lot);
          assert.deepEqual([solid.x,solid.y,solid.width,solid.depth],b.rect);
          assert.equal(solid.height,b.spec.levels*metre*(b.spec.kind==='housing'?3.05:3.45));
          if(b.spec.kind==='housing')assert.equal([...residentialUnits(lot)].length,b.spec.units);
          assert.equal(blocker('street',...b.point,world,true),undefined);
          const [x,y,w,h]=b.rect;
          for(const u of [x+1,x+w/2,x+w-1])for(const v of [y+1,y+h/2,y+h-1])
            assert.ok(blocker('street',u,v,world,true));
          doors++;
        }
        count++;
      }
    }
  }
  assert.equal(count,map.view().manifest.summary.streets.stationLifts);
  assert.ok(doors>100);
});

test('reclaimed frontage releases precisely its own wall and retains non-enumerable taper functions',()=>{
  const id='road-123',key='stop33',stop=[120,130,'房屋','进入',[104,106,17,18]];
  const tile={key:33,x:100,y:100,stops:{[id]:stop,[key]:[123,123,'公交站']},
    lots:[{plotId:id,use:'residential',tower:{floors:5}}],boxes:[[4,6,17,18],[4,6,17,19],[1,1,5,6,'bus-sign']]};
  tile.towers=[...tile.lots];
  const grader=()=>({half:96});
  Object.defineProperty(tile,'streetSection',{value:grader});
  const projection=nativeProjection({isLegacy:q=>q===id});
  const displayed=projection.project(tile);
  assert.equal(displayed.streetSection,grader);
  assert.equal(Object.getOwnPropertyDescriptor(displayed,'streetSection').enumerable,false);
  assert.deepEqual(displayed.boxes,tile.boxes.slice(1));
  assert.deepEqual(displayed.towers,[]);
  assert.deepEqual(displayed.stops,{[key]:tile.stops[key]});
  assert.equal(displayed.lots[0].use,undefined);
  assert.equal(tile.stops[id],stop);
  assert.equal(tile.towers.length,1);
  assert.equal(tile.boxes.length,3);
  for(const lot of [{firm:0},{site:'work'},{rebuilt:true},{terminal:'航空'}]){
    const retained={...tile,lots:[{...tile.lots[0],...lot}]};
    assert.equal(projection.project(retained),retained);
  }
});

test('the old map cache cannot overwrite a new home or a registered district service',live,async()=>{
  const {world,streets,map,original}=await mount();
  for(const [id,old] of [['plot-ginkgo-003',[7844110,8347160]],['district-0-0',[7893670,8350040]]]){
    const lot=await map.locate(id);
    await streets.ensure(...lot.point);
    assert.ok(world.at(...lot.point).stops[id]);
    const venue=world.venues.get(id);
    assert.equal(venue.measured.id,id);
    assert.equal(world.at(...old).stops[id],undefined);
    assert.ok(original.at(...old).stops[id]);
    assert.equal(world.venues.get(id),venue);
    assert.ok(!world.at(...old).lots.some(l=>l.plotId===id));
    for(let n=0;n<264;n++)original.at(3000000+n*840,4000000);
    original.at(...old);
    assert.equal(world.venues.get(id),venue);
    assert.deepEqual(streets.door(id).point,lot.point);
  }
  const core=world.at(coreX+100,coreY+100);
  for(const id of ['bank','home','shop','school']){
    assert.ok(!core.stops[id]);
    assert.equal(core.stops['former/'+id][3],'查找新址');
  }
});

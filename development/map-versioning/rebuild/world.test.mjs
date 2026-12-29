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
import {metre} from '../../../site/city2d-grid.js';

const root=process.env.REVISE_ROOT;
const live={skip:!root};
async function mount(){
  const read=path=>readFile(join(root,path)),pin=JSON.parse(await read('pin.json'));
  const map=await createNationalMap({read,pin,acceptCandidate:true});
  const world=expand(region(simulate(0)),0,()=>{}),streets=createRebuildWorld(map);
  const poi=new Map();
  streets.install(world,(tile,add)=>{
    for(const [key,p] of Object.entries(tile.stops))if(add)poi.set(key,p);else poi.delete(key);
  });
  return {world,streets,map,poi};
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
        assert.ok(tile.rebuild);
        assert.equal(streets.gate(stop.id).stationId,station.id);
        assert.deepEqual(poi.get(stop.id).slice(0,2),stop.point);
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
          const t=world.at(...b.point),lot=t.lots.find(l=>l.plotId===b.id);
          assert.ok(lot);
          assert.equal(world.venues.get(b.id),lot);
          assert.equal(streets.door(b.id),lot.measured);
          assert.deepEqual(t.stops[b.id].slice(0,2),b.point);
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
  assert.equal(count,26);
  assert.ok(doors>100);
});

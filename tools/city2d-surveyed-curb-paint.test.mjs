import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {streetStops} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {campusFederalBus} from '../site/city2d-campus-federal-bus.js';
import {xuelinBus} from '../site/city2d-xuelin-bus.js';
import {resolveSurveyedBusCurb,surveyedBusCurbPaint} from '../site/city2d-physical-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
function measuredWorld(){
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};
 expand(world,0,()=>{});
 const at=world.at,revision=world.busGroundRevision;
 let reads=0,bump=0;
 world.at=(x,y)=>{reads++;return at(x,y)};
 world.busGroundRevision=()=>revision()+bump;
 return {world,index:()=>reads,revise:()=>bump++,tile:s=>at(s.i*width,originY(s.j))};
}
const signature=p=>p&&[p.id,p.x+16,p.y-16,p.x-21,p.y-57,...p.entrance];
test('120 walking-frame paints in two real districts preserve every bus stop marker but reuse the same path survey',t=>{
 const pick=surveyedBusCurbPaint(),r=measuredWorld();
 for(const station of [campusFederalBus.stops[0],xuelinBus.stops[0]]){
  const tile=r.tile(station),a=[],b=[],p0=r.index();
  for(let i=0;i<120;i++)a.push(signature(resolveSurveyedBusCurb(r.world,station,tile)));
  const p1=r.index();
  for(let i=0;i<120;i++)b.push(signature(pick(r.world,station,tile)));
  const p2=r.index();
  assert.ok(a[0],station.name);assert.deepEqual(a,b);
  assert.ok(p1-p0>=120&&p2-p1<=.02*(p1-p0));
  t.diagnostic(station.name+': '+(p1-p0)+' → '+(p2-p1)+' world tile reads, 120 identical signs');
 }
});

test('road geometry revision, new tile, changed real entrance and another world invalidate the paint result',()=>{
 const station=campusFederalBus.stops[0],r=measuredWorld(),tile=r.tile(station),pick=surveyedBusCurbPaint();
 const point=pick(r.world,station,tile);assert.ok(point);
 const obstruction=[point.x-tile.x-2,point.y-tile.y-2,4,4];
 tile.boxes.push(obstruction);r.revise();
 assert.equal(pick(r.world,station,tile),null);
 assert.equal(resolveSurveyedBusCurb(r.world,station,tile),null);
 tile.boxes.pop();r.revise();
 assert.deepEqual(pick(r.world,station,tile),point);
 const entry=tile.stops[station.busCurb.entrance],name=entry[2];entry[2]='更名';
 assert.equal(pick(r.world,station,tile),null);
 entry[2]=name;
 const replaced={...tile}, beforeReplace=r.index();
 assert.deepEqual(pick(r.world,station,replaced),point);
 assert.ok(r.index()>beforeReplace,'new tile object revalidates even under the same revision');
 const other=measuredWorld(),old=other.index();
 assert.deepEqual(pick(other.world,station,other.tile(station)),point);
 assert.ok(other.index()>old,'the other world does not borrow cached proof');
});

test('the memo is called only for rendering; strict direct approach and boarding checks remain wired',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.equal(source.match(/paintSurveyedCurb\(/g)?.length,1);
 assert.match(source,/station\.resolved\?\?paintSurveyedCurb\(world,station,tile\)/);
 assert.match(source,/const curb=resolveSurveyedBusCurb\(world,station,tile\)/);
 assert.match(source,/visibleStreetBusBoarding\(bus,rendered,x,y,\{walkable,bodies:roadBodies\}\)/);
 assert.match(source,/pedestrianVehicleBlocked\(roadBodies/);
});

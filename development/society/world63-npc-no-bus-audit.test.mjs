import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,locate,sidewalk} from '../../site/city2d-routine.js';
import {create,view} from './model.mjs';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {blocker} from '../../site/city2d-geometry.js';

const scene=()=>expand(region(simulate(0)),0,()=>{});
const closeDoor=(map,x,y)=>{
 const tile=map.at(x,y);
 assert.equal(blocker('street',x,y,map,true),undefined);
 tile.boxes.push([x-tile.x-6,y-tile.y-6,12,12]);
 assert.ok(blocker('street',x,y,map,true));
};
test('civic-29 can reach an actual school by foot even when a real bus cannot depart',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const clear=scene(),closed=scene(),companies=view(create(0),'audit').firms;
 const p=identity('civic-29');
 assert.deepEqual([p.name,p.job],['杨安','校长']);
 const bus=compileApricotBus(clear),platform=bus.stations[0];
 assert.equal(platform.name,'杏花北苑');
 assert.ok(apricotBusAt(1000,bus)); // actual geometry and operating phase
 closeDoor(closed,platform.footX,platform.footY);
 const unavailable=compileApricotBus(closed);
 assert.equal(unavailable,null);
 assert.equal(apricotBusAt(1000,unavailable),null);
 const times=[0,15300000,16500000,17580000,17610000];
 const poses=map=>times.map(t=>locate(map,p,t,companies,{},true));
 const normal=poses(clear),noBus=poses(closed);
 assert.deepEqual(noBus,normal);
 const [home,early,late,,work]=noBus;
 assert.equal(home.room,'road-966376566:1');
 assert.equal(work.room,'district-0-5:1');
 assert.equal(work.activity,'在岗');
 assert.deepEqual([early.room,late.room],['street','street']);
 assert.equal(early.speech.actuallyWalking,true);
 assert.equal(late.speech.actuallyWalking,true);
 assert.ok(Math.hypot(early.x-late.x,early.y-late.y)>100);
 const foot=sidewalk(closed,home.door,work.door);
 assert.ok(foot.total/24>63&&foot.total/24<65); // tested route length, not an ETA

 // Control: loss of the walking route, not just loss of a bus, is an open
 // issue for this unsurveyed worker. The schedule still places him in school.
 const both=scene();
 closeDoor(both,platform.footX,platform.footY);
 closeDoor(both,...work.door);
 assert.equal(sidewalk(both,home.door,work.door).total,0);
 const during=locate(both,p,16500000,companies,{},true);
 const after=locate(both,p,17610000,companies,{},true);
 assert.equal(during.speech.actuallyWalking,false);
 assert.equal(after.room,'district-0-5:1');
 assert.equal(after.activity,'在岗');
});

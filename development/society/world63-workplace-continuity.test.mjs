import test from 'node:test';
import assert from 'node:assert/strict';
import {byDoor,builds,districtSites} from '../../site/city2d-development.js';
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {blocker} from '../../site/city2d-geometry.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceDoorApproach} from './world63-workplace-door.mjs';
import {resumeWorkplace} from './world63-workplace-resume.mjs';
import {communityDirectory} from './world63-workplace-community.mjs';
import {communityContinuity} from './world63-workplace-continuity.mjs';
import {surveyFormerDoors} from '../../tools/xl32-g09-reentry.mjs';

const create=(year=0)=>expand(region(simulate(year)),year,()=>{});
const open=kind=>({phase:'open',kind});
const survey=surveyFormerDoors();
function client(map,records,flags={}){
  const shared={getMap:()=>map,getRecords:()=>records,active:()=>flags.live!==false,byDoor,builds,
    width,originY,workplaceDoorApproach,pedestrianRoadPlace,
    walkable:(a,b)=>!flags.closed&&!blocker('street',a,b,map,true)};
  const opts={...shared,map,development:records,owner:true,national:true,blocker,schools:[]};
  const directory=communityDirectory(shared);
  return {opts,directory,...communityContinuity({...shared,directory,resume:resumeWorkplace,survey})};
}
const pose=(id,access,floor=1)=>Object.freeze({version:2,mode:'national-63',scene:'indoor',
  x:420,y:250,locationId:id,streetX:access.point[0],streetY:access.point[1],floor});
function checkOutside(map,id,p){
  const tile=map.at(...p),gap=q=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  assert.ok(!blocker('street',...p,map,true));
  assert.notEqual(pedestrianRoadPlace(tile,...p),'road');
  assert.ok(gap(tile.stops[id])<29);
  assert.ok(Object.entries(tile.stops).every(([other,o])=>other===id||gap(o)>gap(tile.stops[id])));
}

test('63 cities: real single-door visits survive the second opening in either order and on either floor',()=>{
  assert.deepEqual(surveyFormerDoors(12),survey);
  let loaded=0,exits=0,side=0;
  for(const year of [0,12]){
    const map=create(year);
    for(const slot of [2,3])for(const kind of [1,2,3]){
      const first=districtSites.filter(q=>q.slot===slot);
      const second=districtSites.filter(q=>q.slot!==slot);
      const alone=Object.fromEntries(first.map(q=>[q.id,open(kind)]));
      map.syncSites({});map.syncSites(alone);
      const old=first.map(q=>[q.id,workplaceDoorApproach(map,q.id)]);
      for(const k of [0,1,2,3]){
        map.syncSites(alone);
        const records={...alone,...Object.fromEntries(second.map(q=>[q.id,open(k)]))};
        const {exit,restore,opts}=client(map,records);
        for(const [id,before] of old){
          const footprint=before&&{x:before.point[0],y:before.point[1]};
          checkOutside(map,id,exit(id,footprint));
          exits++;
          if(!before){side++;continue}
          for(const floor of [1,2]){
            const saved=pose(id,before,floor);
            assert.equal(resumeWorkplace(saved,opts),null); // the pre-fix regression
            assert.equal(restore(saved,opts)?.plotId,id);
            assert.deepEqual(saved,pose(id,before,floor));
            loaded++;
          }
        }
      }
    }
  }
  assert.deepEqual({loaded,exits,side},{loaded:7312,exits:6048,side:2392});
});

test('legacy feet near the lane must have been valid before and be safe on the current map',()=>{
  const map=create(),id='road-903635414',next='road-903635415';
  const records={[id]:open(1)};
  map.syncSites(records);
  const before=workplaceDoorApproach(map,id),p=pose(id,before);
  const saved=Object.freeze({...p,streetX:p.streetX-14.875735952,streetY:p.streetY-4});
  const flags={},api=client(map,records,flags),{restore,opts,exit}=api;
  assert.equal(restore(saved,opts)?.plotId,id);
  const oldPoint={x:p.streetX+1,y:p.streetY};
  assert.deepEqual(exit(id,oldPoint),[oldPoint.x,oldPoint.y]);
  records[next]=open(2);
  flags.closed=true;
  assert.equal(exit(id,oldPoint),null);
  flags.closed=false;
  checkOutside(map,id,exit(id,oldPoint));
  assert.equal(restore(saved,opts)?.plotId,id);
  for(const changes of [{streetX:p.streetX+29},{streetY:p.streetY+4},{streetX:NaN},
      {locationId:next},{floor:0},{floor:1.5},{floor:3},{x:4},{x:100,y:160},
      {version:1},{mode:'other'},{streetY:null}])
    assert.equal(restore({...saved,...changes},opts),null,JSON.stringify(changes));
  assert.equal(restore({...saved,scene:'street'},opts),undefined);
  assert.equal(restore(saved,{...opts,owner:false}),undefined);
  assert.equal(restore(saved,{...opts,national:false}),undefined);
  flags.live=false;
  assert.equal(restore(saved,opts),null);
  flags.live=true;
  const t=map.at(p.streetX,p.streetY),current=workplaceDoorApproach(map,id);
  assert.equal(restore(pose(id,current),opts)?.plotId,id);
  const sibling=map.venues.get(next);
  map.venues.delete(next);
  assert.equal(restore(saved,opts),null);
  assert.equal(exit(id,oldPoint),null);
  map.venues.set(next,sibling);
  const stop=t.stops[id];
  t.stops[id]=[stop[0]+1,...stop.slice(1)];
  assert.equal(restore(saved,opts),null);
  assert.equal(exit(id,oldPoint),null);
  t.stops[id]=stop;
  records[next]={phase:'building',kind:2};
  assert.equal(restore(saved,opts),null);
  records[next]=open(3);
  assert.equal(restore(saved,opts),null);
  records[next]=open(2);
  records[id]=open(0);
  assert.equal(restore(saved,opts),undefined);
  records[id]=open(3);
  assert.equal(restore(saved,opts),null);
});

test('the original resolver retains control of housing, unopened sites and unrelated locations',()=>{
  const map=create(),id='road-903635414',next='road-903635415',p={x:0,y:0};
  let writes=0;
  map.syncSites=()=>{writes++};
  const records={[id]:open(0),[next]:open(3)};
  const {exit}=client(map,records);
  for(const key of [id,'home','shop','school','metro-0','district-1-4'])assert.equal(exit(key,p),undefined);
  records[id]={kind:1,phase:'building'};
  assert.equal(exit(id,p),undefined);
  assert.equal(writes,0);
});

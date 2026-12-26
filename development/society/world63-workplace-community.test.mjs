import test from 'node:test';
import assert from 'node:assert/strict';
import {byDoor,districtSites,builds} from '../../site/city2d-development.js';
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {cityNames} from '../../site/city2d-cities.js';
import {communityDirectory} from './world63-workplace-community.mjs';
import {workplaceDoorApproach} from './world63-workplace-door.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=records=>{
  const map=expand(region(simulate(0)),0,()=>{});
  map.syncSites(records);
  return map;
};
function view(ref){
  return communityDirectory({active:()=>ref.active,getRecords:()=>ref.records,
    getMap:()=>{ref.reads++;return ref.map},width,originY,byDoor,builds,cityNames,
    pedestrianRoadPlace,workplaceDoorApproach,
    walkable:(x,y)=>!ref.blocked&&!blocker('street',x,y,ref.map,true)});
}
const store='road-903635414',key='door:'+store;
const open=kind=>({phase:'open',kind});
const state=records=>({records,active:true,reads:0});
test('search only completed service parcels, without loading remote streets or exposing account data',()=>{
  const records={[store]:{...open(1),sponsor:'never-display'},'unlisted':open(1)};
  const ref=state(records),index=view(ref);
  const [row]=index.rows();
  assert.equal(index.rows().length,1);
  assert.equal(row.key,key);
  assert.equal(row.name,'生鲜小店');
  assert.ok(row.aliases.includes('松泽市生鲜小店'));
  assert.match(row.detail,/松泽市 · 甲区西侧 · 已建成/);
  const stamp=index.stamp();
  assert.ok(!JSON.stringify([stamp,row]).includes('never-display'));
  assert.equal(index.covers(key),true);
  for(const bad of [null,store,'door:unlisted','door:school','door:post-0-2'])
    assert.equal(index.covers(bad),false);
  for(const record of [open(0),open(4),open('1'),{phase:'building',kind:2},null]){
    records[store]=record;
    assert.deepEqual(index.rows(),[]);
    assert.notEqual(index.stamp(),stamp);
    assert.equal(row.point(),null);
  }
  records[store]=open(2);
  assert.notEqual(index.stamp(),stamp);
  assert.equal(row.point(),null);
  ref.active=false;
  assert.equal(index.covers(key),false);
  assert.deepEqual(index.rows(),[]);
  assert.equal(ref.reads,0);
});

test('real shop point is off the carriageway and keeps the original foot when safe',()=>{
  const ref=state({[store]:open(1)}),index=view(ref);
  ref.map=world(ref.records);
  const [row]=index.rows(),foot=row.point();
  const t=ref.map.at(...foot),door=t.stops[store];
  assert.equal(pedestrianRoadPlace(t,door[0],door[1]),'road');
  assert.notEqual(pedestrianRoadPlace(t,...foot),'road');
  assert.equal(Math.hypot(door[0]-foot[0],door[1]-foot[1]),18);
  const entered={x:foot[0]+1,y:foot[1]};
  assert.deepEqual(index.exit(store,entered),[entered.x,entered.y]);
  for(const previous of [null,{x:0,y:0},{x:Infinity,y:0},{x:door[0],y:door[1]}])
    assert.deepEqual(index.exit(store,previous),foot);
  assert.equal(index.exit('school',entered),undefined);
  ref.blocked=true;
  assert.equal(row.point(),null);
  ref.blocked=false;
  ref.map=world({});
  assert.equal(row.point(),null);
  assert.equal(index.exit(store,entered),undefined);
});

test('both sides of the same block have distinct reachable doors for all three uses',()=>{
  for(const kind of [1,2,3]){
    const ref=state(Object.fromEntries(districtSites.map(q=>[q.id,open(kind)])));
    const index=view(ref),rows=index.rows();
    assert.equal(rows.length,252);
    assert.equal(new Set(rows.map(row=>row.key)).size,252);
    assert.equal(new Set(rows.map(row=>row.detail)).size,252);
    assert.equal(new Set(rows.map(row=>row.city)).size,63);
    assert.equal(ref.reads,0);
    ref.map=world(ref.records);
    for(const {name,key,point} of rows){
      const id=key.slice(5);
      assert.equal(name,builds[kind].name);
      const p=point(),q=byDoor.get(id),t=ref.map.at(q.i*width,originY(q.j));
      const gap=stop=>Math.hypot(stop[0]-p[0],stop[1]-p[1]);
      assert.ok(gap(t.stops[id])<29);
      assert.notEqual(pedestrianRoadPlace(t,...p),'road');
      assert.equal(!!blocker('street',...p,ref.map,true),false);
      for(const [other,stop] of Object.entries(t.stops))
        if(other!==id)assert.ok(gap(stop)>gap(t.stops[id]));
    }
  }
});

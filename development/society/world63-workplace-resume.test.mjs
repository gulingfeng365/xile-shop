import test from 'node:test';
import assert from 'node:assert/strict';
import {width,originY,region,simulate,services} from '../../site/city2d-region.js';
import {towns,counters,address,jobAt} from '../../site/city2d-jobs.js';
import {blocker,furniture} from '../../site/city2d-geometry.js';
import {schools} from '../../site/city2d-schools.js';
import {post} from '../../site/city2d-service.js';
import {byDoor,districtSites,builds} from '../../site/city2d-development.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {workplaceDoorApproach} from './world63-workplace-door.mjs';
import {expand} from '../../site/city2d-roam.js';
import {seat} from '../../site/city2d-lesson.js';
import {libraryTable,stacks} from '../../site/city2d-reading.js';
import {resumeWorkplace} from './world63-workplace-resume.mjs';
import {roomDirectory,checkFloorPoint} from './world63-workplace-panel.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {installWorkplaceClient} from '../../tools/xl32-g09-host.mjs';
import {readFileSync} from 'node:fs';

assert.equal(process.env.CITY_NATIONAL,'1');
const create=()=>expand(region(simulate(0)),0,()=>{});
const world=create();
const options=map=>({map,owner:true,national:true,post,schools,width,originY,blocker,
  walkable:(x,y)=>!blocker('street',x,y,map,true)});
const pose=v=>({version:2,mode:'national-63',scene:'indoor',locationId:v.plotId,floor:v.floor,
  streetX:v.entrance.approach[0],streetY:v.entrance.approach[1],x:420,y:250});

test('cold and warm reload return only the recorded public venue after a valid street approach',()=>{
  const other=create(),opts=options(other);
  let n=0;
  for(const r of towns.map((_,i)=>post(i,2)).concat(schools)){
    const v=workplaceSpace(world,r.id),p=pose(v);
    const first=resumeWorkplace(p,opts);
    assert.ok(first,r.id);
    assert.equal(first.plotId,r.id);
    assert.equal(first,other.venues.get(r.id));
    assert.equal(resumeWorkplace({...p,floor:v.top},opts),first);
    assert.equal(resumeWorkplace({...p,floor:v.top+1},opts),null);
    n++;
  }
  assert.equal(n,1197);
  console.log({validDoors:n,registeredWorkers:0});
});

test('wrong entrance, floor, blocked foot, closed lot and incompatible map fail closed',()=>{
  const saved=pose(workplaceSpace(world,post(0,2).id)),opts=options(world);
  const call=(o,p)=>resumeWorkplace({...saved,...o},{...opts,...p});
  for(const bad of [{floor:3},{floor:1.5},{x:100,y:160},{x:NaN},{streetX:NaN},{streetY:-1},
    {streetX:0},{locationId:post(1,2).id},{locationId:'post-63-2'}])assert.equal(call(bad),null);
  assert.equal(call({}, {walkable:()=>false}),null);
  assert.equal(call({}, {map:{...world,venues:new Map()}}),null);
  const original=world.at(saved.streetX,saved.streetY),door=original.stops[saved.locationId];
  const closer={...original,stops:{...original.stops,other:[saved.streetX,saved.streetY]}};
  assert.equal(call({}, {map:{...world,at:()=>closer}}),null);
  assert.equal(call({streetX:door[0]+29,streetY:door[1]}),null);
  const closed={...world.venues.get(saved.locationId),closed:true};
  const fake={...original,lots:[closed]};
  assert.equal(call({},{map:{...world,at:()=>fake,venues:new Map([[saved.locationId,closed]])}}),null);
  const library=pose(workplaceSpace(world,schools[0].id,3));
  assert.equal(call({...library,x:400,y:340}),null);
  for(const o of [{scene:'street'},{locationId:'road-456789'},{locationId:'school'},
      {locationId:address(0,4).id},{locationId:'metro-0'},{locationId:'post-1-1'},{locationId:'home'}])
    assert.equal(call(o),undefined);
  assert.equal(call({}, {owner:false}),undefined);
  assert.equal(call({}, {national:false}),undefined);
  assert.equal(resumeWorkplace(null,opts),undefined);
});

test('directory uses actual room actions and rejects occupied, stale or employee-only targets',()=>{
  const fixtures={services,counters,seat,schools,jobAt,libraryTable,stacks,furniture};
  const v=workplaceSpace(world,address(0,4).id),lot=world.venues.get(v.plotId);
  const points={service:[420,250,'导诊台'],counter:[166,236,'药房'],exit:[420,490,'出口'],stairs:[630,450,'楼梯']};
  const scene={lot,room:v.room,points,fixtures,floor:1,position:[420,490],people:[],
    walkable:(u,v)=>!blocker(lot.plotId+':1',u,v,world,true)};
  const d=roomDirectory(scene),point=d.targets.find(t=>t.action==='counter');
  assert.equal(d.staff.length,10);
  assert.equal(d.targets.length,8);
  assert.equal(checkFloorPoint(d,d.staff[0],scene),'changed');
  assert.equal(checkFloorPoint(d,{...point},scene),'changed');
  assert.equal(checkFloorPoint(d,point,scene),'available');
  assert.equal(checkFloorPoint(d,point,{...scene,people:[[169,230]]}),'busy');
  assert.equal(checkFloorPoint(d,point,{...scene,room:v.plotId+':2'}),'changed');
  assert.equal(checkFloorPoint(d,point,{...scene,position:[170,240]}),'here');
  assert.equal(checkFloorPoint(d,point,{...scene,people:null}),'changed');
  assert.equal(checkFloorPoint(d,point,{...scene,points:{...points,counter:[110,222]}}),'changed');
  assert.equal(roomDirectory({...scene,lot:{...lot,closed:true}}),null);
  assert.equal(roomDirectory({...scene,points:{...points,exit:[1,1]}}),null);
  const fire=workplaceSpace(world,post(0,2).id);
  const fireScene=roomDirectory({...scene,room:fire.room,lot:world.venues.get(fire.plotId)});
  assert.deepEqual(fireScene.targets.map(t=>t.key),['service','stairs','exit']);
});

test('client hook refuses double insertion and leaves movement and pose writers unchanged',()=>{
  const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
  const integrate=s=>installWorkplaceClient(s,'./city2d-service.js');
  const output=integrate(source);
  assert.throws(()=>integrate(output));
  assert.throws(()=>integrate(source.replace('function destinations(){','')));
  assert.throws(()=>installWorkplaceClient(source,'https://invalid.invalid/script'));
  for(const [start,end] of [['function plan(','const buttons='],['function walkable(','const pois='],
    ['function currentPose()','function savedRailArrivalPose(']]){
    assert.ok(source.indexOf(start)>=0&&source.indexOf(end)>source.indexOf(start));
    assert.equal(source.slice(source.indexOf(start),source.indexOf(end)),
      output.slice(output.indexOf(start),output.indexOf(end)));
  }
});

test('completed workplaces survive cold reload in both floors with their original street foot',()=>{
  const setup=development=>{
    const map=create();
    map.syncSites(development);
    return {...options(map),byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach};
  };
  let checked=0;
  for(const kind of [1,2,3]){
    const records=Object.fromEntries(districtSites.map(q=>[q.id,{kind,phase:'open'}]));
    const from=setup(records),to=setup(records);
    for(const q of districtSites){
      const v=workplaceSpace(from.map,q.id),saved=pose(v);
      assert.equal(v.top,2);
      for(const floor of [1,2]){
        const lot=resumeWorkplace({...saved,floor},to);
        assert.equal(lot?.plotId,q.id);
        assert.equal(lot.use,builds[kind].use);
        assert.equal(to.map.venues.get(q.id),lot);
        checked++;
      }
      assert.equal(resumeWorkplace({...saved,floor:3},to),null);
    }
  }
  assert.equal(checked,1512);
});

test('apartments stay with housing, closed or mismatched premises and road feet are rejected',()=>{
  const id='road-1046367802',q=byDoor.get(id),development={[id]:{phase:'open',kind:1}};
  const map=create();
  map.syncSites(development);
  const opts={...options(map),byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach};
  const v=workplaceSpace(map,id),saved=pose(v),lot=map.venues.get(id),tile=map.at(q.i*width,originY(q.j));
  const go=(props,pose)=>resumeWorkplace({...saved,...pose},{...opts,...props});
  assert.equal(go(),null); // An approach 30 units away is outside the door.
  [saved.streetX,saved.streetY]=v.entrance.position;
  assert.equal(go(),lot);
  assert.equal(go({},{streetY:saved.streetY-4}),lot);
  assert.equal(go({walkable:(u,v)=>v!==saved.streetY-2},{streetY:saved.streetY-4}),null);
  assert.equal(go({development:{[id]:{phase:'open',kind:0}}}),undefined);
  assert.equal(go({development:{}}),null);
  for(const rec of [{kind:1,phase:'building'},{kind:2,phase:'open'},{kind:1.5,phase:'open'}])
    assert.equal(go({development:{[id]:rec}}),null);
  assert.equal(go({pedestrianRoadPlace:()=> 'road'}),null);
  assert.equal(go({},{streetX:0}),null);
  assert.equal(go({},{x:1,y:1}),null);
  assert.equal(go({},{floor:2.5}),null);
  const moved={...tile,stops:{...tile.stops,[id]:[tile.stops[id][0]+1,...tile.stops[id].slice(1)]}};
  assert.equal(go({map:{...map,at:()=>moved}}),null);
  const changed={...lot,closed:true};
  assert.equal(go({map:{...map,venues:new Map([[id,changed]]),at:()=>({...tile,lots:[changed]})}}),null);
  map.syncSites({});
  assert.equal(go(),null);
});

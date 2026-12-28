import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {width,originY,region,simulate} from '../../site/city2d-region.js';
import {cityNames} from '../../site/city2d-cities.js';
import {blocker} from '../../site/city2d-geometry.js';
import {post} from '../../site/city2d-service.js';
import {expand} from '../../site/city2d-roam.js';
import {searchDestinations} from '../../site/city2d-destination-search.js';
import {rescueDestinations} from './world63-workplace-locator.mjs';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {installRescueLocator,installWorkplaceClient} from '../../tools/xl32-g09-host.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const make=()=>expand(region(simulate(0)),0,()=>{});
let map=make(),calls=0;
const opts={owner:true,national:true,post,cityNames,width,originY,getMap:()=>map,
  destinationTile:(i,j)=>{calls++; return map.at(i*width,originY(j))},
  publicDoorPoint:(tile,id)=>tile.stops[id],
  walkable:(x,y,n)=>n===0&&!blocker('street',x,y,map,true)};
const stations=rescueDestinations(opts),all=[...stations.values()];

test('the cold national finder reads no tiles until selection and resolves only the 63 real rescue posts',()=>{
  assert.equal(all.length,63);
  const start=workplaceSpace(map,'school').entrance.position;
  for (const [city,town] of cityNames.entries()) {
    const item=all[city];
    assert.equal(item.key,'door:post-'+city+'-2');
    assert.equal(item.city,city);
    for (const q of [town+'消防救援站',town+'消防站']) {
      assert.deepEqual(searchDestinations([...all,item],q,start),[item]);
    }
  }
  assert.deepEqual(searchDestinations(all,'驻军营区',start),[]);
  assert.equal(searchDestinations(all,'消防站',start).length,12);
  assert.equal(calls,0);
  for (const item of all) {
    const p=item.point(),v=workplaceSpace(map,item.key.slice(5));
    assert.ok(p,item.key);
    assert.deepEqual(p,v.entrance.position);
    assert.equal(v.name,item.name);
    p[0]=0;
    assert.deepEqual(item.point(),v.entrance.position);
  }
  assert.equal(calls,126);
});

test('cached labels cannot navigate to a closed or replaced post, moved marker or impassable foot',()=>{
  const q=post(0,2),id=q.id,first=all[0];
  const tile=opts.destinationTile(q.i,q.j),lot=map.venues.get(id),p=tile.stops[id];
  const point=(replacement,other={})=>{
    const current={...tile,lots:[replacement],...other};
    return rescueDestinations({...opts,destinationTile:()=>current,
      getMap:()=>({venues:new Map([[id,replacement]]),at:()=>current})}).get(first.key).point();
  };
  assert.deepEqual(point(lot),p.slice(0,2));
  for (const bad of [{closed:true},{site:'building'},{rebuilt:true},{branch:1},{city:1},
    {name:'旧牌'},{facing:'W'},{use:'residential'},{terminal:true},{u:lot.u+1}])
    assert.equal(point({...lot,...bad}),null);
  for (const bad of [{x:0},{place:{}},{lots:[lot,lot]},{lots:[]},{stops:{}},
    {stops:{[id]:[p[0]+1,p[1],p[2]]}},{stops:{[id]:[p[0],NaN,p[2]]}}])
    assert.equal(point(lot,bad),null);
  for (const bad of [{walkable:()=>false},{publicDoorPoint:()=>[1,1]},
    {destinationTile:()=>null},{getMap:()=>({venues:new Map()})}])
    assert.equal(rescueDestinations({...opts,...bad}).get(first.key).point(),null);
  for (const bad of [{owner:false},{national:false},{cityNames:cityNames.slice(0,3)},
    {post:city=>post(city,1)}])assert.equal(rescueDestinations({...opts,...bad}).size,0);
  map=make();
  assert.deepEqual(first.point(),p.slice(0,2));
  assert.notEqual(map.venues.get(id),lot);
});

test('the single finder hook leaves original navigation, rooms, cache key and trip choice untouched',()=>{
  const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
  const path='./city2d-service.js';
  const input=installWorkplaceClient(source,path),output=installRescueLocator(input,path);
  assert.throws(()=>installRescueLocator(source,path));
  assert.throws(()=>installRescueLocator(input,path+'?v=other'));
  assert.throws(()=>installRescueLocator(output,path));
  assert.throws(()=>installRescueLocator(input.replace('generated.has(entry.key)','false'),path));
  for (const [start,end] of [['function plan(','const buttons='],['function walkable(','const pois='],
    ['function destinationEntriesStamp(','function destinationEntries('],
    ['function currentPose()','function savedRailArrivalPose('],
    ['function installDestinationSearch(){','function paintMatches()']]) {
    assert.ok(input.indexOf(start)>=0&&input.indexOf(end)>input.indexOf(start));
    assert.equal(input.slice(input.indexOf(start),input.indexOf(end)),
      output.slice(output.indexOf(start),output.indexOf(end)));
  }
});

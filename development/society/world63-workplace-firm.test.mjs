import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {frontage,towns,industries as products} from '../../site/city2d-jobs.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {cityNames} from '../../site/city2d-cities.js';
import {workplaceSpace} from './world63-workplace-space.mjs';
import {resumeFirmVisit} from './world63-workplace-firm.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
function fixture(){
  const companies=towns.flatMap((_,city)=>Array.from({length:9},(_,j)=>({
    name:'试点'+city+'-'+j,city,sector:j+3,open:true,sites:[j*2,j*2+1]})));
  const map=expand(region(simulate(0)),0,()=>{});
  map.syncFronts(companies);
  return {map,companies,national:true,owner:true,width,originY,frontage,products,cityNames,blocker,pedestrianRoadPlace,
    walkable:(x,y)=>!blocker('street',x,y,map,true)};
}
const pose=(id,[streetX,streetY],floor=1)=>Object.freeze({version:2,mode:'national-63',scene:'indoor',
  locationId:id,x:420,y:250,floor,streetX,streetY});

test('registered head offices and branches use live stairs, including a named arterial',()=>{
  const before=fixture(),after=fixture();
  let count=0;
  for(const f of before.companies)for(const n of f.sites){
    const {id}=frontage(f.city,n),v=workplaceSpace(before.map,id);
    assert.ok(v,id);
    assert.equal(v.top,f.sector===6?2:3);
    for(let floor=1;floor<=v.top;floor++){
      const p=pose(id,v.entrance.approach,floor);
      const lot=resumeFirmVisit(p,after);
      assert.equal(lot?.plotId,id);
      assert.equal(lot.name,f.name+(n%2?'分店':''));
      assert.equal(lot,after.map.venues.get(id));
      if(floor>1)assert.equal(workplaceSpace(after.map,id,floor).stations[0].roles.length,0);
      count++;
    }
    assert.equal(resumeFirmVisit(pose(id,v.entrance.position,v.top+1),after),null);
  }
  assert.equal(count,3276);
});

test('wrong floor, stale projection, closed or ambiguous firm and moved doors cannot restore a visit',()=>{
  const opts=fixture(),{map,companies}=opts,q=frontage(0,7);
  const t=map.at(q.i*width,originY(q.j)),d=t.stops[q.id],p=pose(q.id,d,2);
  const verify=(patch={},arg={})=>resumeFirmVisit({...p,...patch},{...opts,...arg});
  assert.equal(verify().plotId,q.id);
  for(const patch of [{floor:3},{floor:1.5},{x:100,y:160},{streetX:d[0]+29},{streetY:NaN},
    {locationId:'front-0-6'},{locationId:'front-1-7'},{locationId:'front-00-7'},
    {locationId:'front-0-648'},{version:1},{mode:'other'}])assert.equal(verify(patch),null);
  for(const patch of [{scene:'street'},{locationId:'home'},{locationId:'post-0-2'}])
    assert.equal(verify(patch),undefined);
  assert.equal(verify({},{owner:false}),undefined);
  assert.equal(verify({},{walkable:()=>false}),null);
  const f=companies[3];
  for(const change of [{sealed:true},{open:false},{sites:[7,6]},{sites:[7,7]},{sites:[]},
    {sector:7},{name:'不同企业'},{city:1}]){
    const current=companies.slice();current[3]={...f,...change};
    assert.equal(verify({},{companies:current}),null);
  }
  assert.equal(verify({},{companies:[...companies,f]}),null);
  d[0]++;
  assert.equal(verify(),null);
  d[0]--;
  t.stops.other=d;
  assert.equal(verify(),null);
});

test('the registry can add a public office, never a police or judicial front',()=>{
  for(const [sector,publicOffice,accepted] of [[0,true,true],[0,false,false],[1,true,false],[2,false,false]]){
    const opts=fixture(),{map,companies}=opts,q=frontage(0,0);
    Object.assign(companies[0],{sector,publicOffice});
    map.syncFronts(companies);
    const door=map.at(q.i*width,originY(q.j)).stops[q.id];
    assert.ok(door);
    assert.equal(!!resumeFirmVisit(pose(q.id,door),opts),accepted);
    if(sector===1||sector===2)assert.equal(workplaceSpace(map,q.id),null);
  }
});

test('neither a stale exit nor an unsafe saved approach can authorize a cached front',()=>{
  const opts=fixture(),{map,companies}=opts,q=frontage(0,1);
  const tile=map.at(q.i*width,originY(q.j)),door=tile.stops[q.id];
  const p=pose(q.id,workplaceSpace(map,q.id).entrance.approach);
  const check=changes=>resumeFirmVisit(p,{...opts,...changes});
  assert.ok(check({}));
  assert.notDeepEqual([p.streetX,p.streetY],door.slice(0,2));
  assert.equal(check({walkable:(u,v)=>u!==door[0]||v!==door[1]}),null);
  for(const [x,y] of [door,[p.streetX,p.streetY]])
    assert.equal(check({pedestrianRoadPlace:(_,u,v)=>u===x&&v===y?'road':null}),null);
  assert.equal(check({map:{...map,at:()=>({...tile,lots:null})}}),null);
  for(const sites of [[0,1,1],[0,1,648],[0,1,-1],[0,1,1.5]]) {
    const current=companies.slice();current[0]={...current[0],sites};
    assert.equal(check({companies:current}),null);
  }
  tile.stops.invalid=null;
  assert.equal(check({}),null);
  delete tile.stops.invalid;
  map.venues.get(q.id).h=NaN;
  assert.equal(check({}),null);
});

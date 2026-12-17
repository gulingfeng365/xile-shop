import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {frontage} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {shopDoorNotice,similarShopDestinations} from '../site/city2d-enterprise.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';

function fixture(){
 const world=expand(region(simulate(0)),0,()=>{});
 const firms=Array.from({length:806},()=>({}));
 for(const [i,open,sites,stock=14,city=0] of [
  [6,true,[]],[800,false,[0],0],[801,true,[1]],[802,true,[2]],
  [803,true,[3],0],[804,true,[4],12,1],[805,true,[5]]
 ]){
  firms[i]={city,sector:6,open,stock,price:5,sites,name:'验收面包房'+i,form:'private'};
 }
 firms[805].sealed=true;
 world.syncFronts(firms);
 function locate({i,j,id}){
  const point=world.at(i*width,originY(j))?.stops[id];
  return point?{lot:world.venues.get(id),point}:null;
 }
 const from=frontage(0,0),{lot,point}=locate(from),[x,y]=point;
 const source=()=>shopDoorNotice(lot,from.id,firms);
 const options=(overrides={})=>similarShopDestinations(source(),firms,{x,y,locate,...overrides});
 return {world,from,lot,point,source,options,firms,locate,x,y};
}

test('closed registered door: read actual status and propose a reachable real business in the same trade',()=>{
 const {world,point,x,y,source,options,firms}=fixture();
 const before=JSON.stringify(firms);
 assert.deepEqual(point.slice(0,2),[7893670,8352920]);
 assert.equal(source().open,false);
 assert.equal(source().stock,0);
 assert.equal(source().product,'营养餐');
 const suggestions=options();
 assert.deepEqual(suggestions.map(p=>p.id),['front-0-1','front-0-2','district-0-6']);
 const first=suggestions[0];
 assert.deepEqual([first.x,first.y],[7894110,8352920]);
 assert.equal(first.stock,14);
 assert.equal(walkingConnectionDistance({x,y},first,{width:world.w,walkable:(x,y)=>!blocker('street',x,y,world,true)}),440);
 assert.equal(JSON.stringify(firms),before,'the signs and route proof submit no inventory/money transaction');
});

test('a lot must be registered to that specific firm; closed, sealed, empty, foreign and physically missing targets are suppressed',()=>{
 const {source,lot,from,options,firms,locate}=fixture();
 assert.equal(shopDoorNotice({...lot,firm:801},from.id,firms),null);
 assert.equal(shopDoorNotice({...lot,site:'building'},from.id,firms),null);
 assert.equal(shopDoorNotice({...lot,city:1},from.id,firms),null);
 assert.equal(shopDoorNotice(lot,'front-0-1',firms),null);
 firms[801].open=false;
 assert.deepEqual(options().map(p=>p.id),['front-0-2','district-0-6']);
 firms[802].sites=[];
 assert.deepEqual(options().map(p=>p.id),['district-0-6']);
 assert.deepEqual(options({locate:q=>q.id==='district-0-6'?null:locate(q)}),[]);
 firms[800].open=true;
 assert.equal(source().open,true,'already open is not falsely advertised closed by cached paint');
});

test('road proof cannot promote a blocked point and a closed primary storefront cannot be a substitute',()=>{
 const {world,x,y,options,firms}=fixture();
 firms[6].open=false;
 const first=options()[0];assert.equal(first.id,'front-0-1');
 assert.equal(walkingConnectionDistance({x,y},first,{width:world.w,
  walkable:(u,v)=>u!==first.x&&!blocker('street',u,v,world,true)}),null);
 assert.ok(options().every(p=>p.id!=='district-0-6'));
});

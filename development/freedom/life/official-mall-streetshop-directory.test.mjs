import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {sunnyMallId,sunnyMallFloor} from '../../../site/city2d-enterprise.js';
import {registeredOpenShopDoors,openMallTradingDirectory} from '../../../site/city2d-mall-catalog.js';
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate,originY,width} from '../../../site/city2d-region.js';
import {national} from '../../../site/city2d-grid.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {nearestSeat} from '../../../site/city2d-nation.js';

(national?test:test.skip)('existing sunny mall desk lists actual open street shops and opens only the existing finder',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50,paused:false});
 const g=await guest(env.db,100),host='http://127.0.0.1';
 let requests=0;
 const read=async()=>{
  requests++;
  const res=await worker.fetch(new Request(host+'/api/world/society',{headers:{cookie:'trial_id='+g.token}}),env);
  assert.equal(res.status,200);return res.json();
 };
 const data=await read();
 const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/晴日商场 · 一楼导览[\s\S]+查看本市营业店面[\s\S]+openMallTradingDirectory/);
 const world=expand(region(simulate(0)),0,()=>{});
 const mallTile=world.at(7842040,8347160),mallLot=world.venues.get(sunnyMallId);
 assert.equal(sunnyMallFloor(mallLot,1),true);
 const origin=mallTile.stops[sunnyMallId],city=nearestSeat(origin[0],origin[1]);
 assert.equal(city,0);
 const locate=({i,j,id})=>{
  const tile=world.at(i*width,originY(j)),p=tile?.stops[id];
  return p?{point:p,lot:world.venues.get(id)}:null;
 };
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 const opts={origin,locate,walkable};
 const bakery=address(city,6);
 const rows=registeredOpenShopDoors(data.firms,city,opts);
 const sale=rows.find(q=>q.id===bakery.id);
 assert.ok(sale,'the existing actual bakery district door is resolved');
 assert.equal(sale.product,'营养餐');
 assert.equal(sale.stock,data.firms[6].stock);
 assert.ok(!rows.some(row=>row.id===sunnyMallId));
 assert.ok(registeredOpenShopDoors(data.firms,city,{...opts,walkable:()=>false}).length===0);
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n;
 const before=changes();
 const dom=()=>{
  const actions={children:[],replaceChildren(...b){this.children=b},append(b){this.children.push(b)},
   contains(b){return this.children.includes(b)}};
  const body={};
  const button=(label,fn)=>({label,fn,remove(){actions.children=actions.children.filter(b=>b!==this)}});
  const get=()=>actions.children.find(b=>b.label.includes(sale.name));
  return {actions,body,button,get};
 };
 const first=dom(),opened=[];
 await openMallTradingDirectory({city,...opts,read,current:()=>true,...first,choices:first.actions,
  openFinder:item=>opened.push(item),back(){}});
 assert.match(first.body.textContent,/不是本馆商户.*不会购买或预留/);
 assert.deepEqual(opened,[]);
 await first.get().fn();
 assert.deepEqual(opened.map(row=>[row.id,row.i,row.j]),[[bakery.id,bakery.i,bakery.j]]);
 assert.equal(changes(),before,'only read the world and select a door');
 assert.equal(requests,3);
 const stale=dom();
 await openMallTradingDirectory({city,...opts,read,current:()=>true,...stale,choices:stale.actions,
  openFinder:()=>{throw Error('stale destination')},back(){}});
 env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.open',json('false')) WHERE kind='firms' AND entity_id='6'").run();
 await stale.get().fn();
 assert.match(stale.body.textContent,/状态已变化/);assert.equal(stale.get(),undefined);
 assert.equal((await read()).account.deposit,100);
 const unknown=dom();
 await openMallTradingDirectory({city,...opts,read:()=>null,current:()=>true,...unknown,choices:unknown.actions,
  openFinder:()=>{throw Error('unobserved destination')},back(){}});
 assert.match(unknown.body.textContent,/无法核对/);assert.equal(unknown.get(),undefined);
});

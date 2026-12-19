import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {readState,writeState} from '../../society/storage.mjs';
import {address} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {marketCard} from '../../../site/city2d-market.js';

(national?test:test.skip)('the original indoor market door uses the same registered supplier status without placing orders',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const who=await guest(env.db),now=0,state=create(now);
 state.people[who.id]=newBlankPlayer();
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const world=expand(region(simulate(0)),0,()=>{},true),door=address(0,10);
 const tile=world.at(door.i*width,originY(door.j));
 assert.equal(door.id,'district-0-10');
 assert.ok(tile.stops[door.id]?.slice(0,2).every(Number.isFinite));
 const lot=world.venues.get(door.id);
 assert.deepEqual([lot.plotId,lot.city,lot.sector,lot.use],[door.id,0,10,'retail']);
 const get=async()=>{
  const r=await worker.fetch(new Request('http://127.0.0.1/api/world/society?crew=0',{
   headers:{cookie:'trial_id='+who.token}
  }),env);
  assert.equal(r.status,200,await r.clone().text());return r.json();
 };
 const snapshot=await get(),supplier=snapshot.firms[10];
 assert.deepEqual([supplier.city,supplier.sector,supplier.open,supplier.sealed],[0,10,true,0]);
 assert.ok(snapshot.bazaars[0].some(x=>x.available&&Number.isSafeInteger(x.price)&&x.item&&x.name));
 let nav=null;
 const box=(label,text)=>({label,text,contents:[],actions:[]});
 function draw(data,formal=true){
  const cards=[];
  marketCard({city:0,data,formalCurrency:formal,selected:0,
   card:(...args)=>{const x=box(...args);cards.push(x);return x},
   button:(parent,text,fn,disabled)=>{const x={text,fn,disabled};parent.actions.push(x);return x},
   el:(parent,tag,text)=>{(parent.contents??=[]).push(text);return {value:null}},
   dialog:{close(){}},travel:x=>{nav=x},counter:()=>assert.fail('read-only quote screen wrote an order')});
  return cards;
 }
 let cards=draw(snapshot);
 assert.equal(cards[0].label,'喜乐城菜市场');
 assert.match(cards[0].contents.join('\n'),/供应单位营业中/);
 cards[0].actions[0].fn();assert.equal(nav.id,door.id);
 assert.ok(cards.slice(1).some(x=>/联邦币/.test(x.text)&&/可购/.test(x.text)));
 assert.doesNotMatch(draw(snapshot,false)[0].contents.join('\n'),/供应单位/);
 const unchanged=()=>env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta!=0').get(who.id).n;
 async function applyFixture(f){
  const r=await readState(env.XILE_DB);Object.assign(r.state.firms[10],f);
  await env.XILE_DB.batch(writeState(env.XILE_DB,r.state,r.version+1,r.previous));
 }
 await applyFixture({open:false});
 const pausedSupplier=await get();assert.ok(pausedSupplier.bazaars[0].every(x=>!x.available));
 cards=draw(pausedSupplier);assert.match(cards[0].contents.join('\n'),/供应单位当前未营业/);
 assert.ok(cards.slice(1).every(x=>x.actions[0]?.disabled===true));
 await applyFixture({open:true,sealed:27});
 const sealed=await get();assert.ok(sealed.bazaars[0].every(x=>!x.available));
 assert.match(draw(sealed)[0].contents.join('\n'),/供应单位已查封/);
 assert.match(draw({...snapshot,firms:[]})[0].contents.join('\n'),/营业状态暂未核实/);
 assert.equal(unchanged(),0);
 for(const raw of [undefined,null,false,true,'0',-1,1.5,Number.MAX_SAFE_INTEGER+1]){
  const firms=[...snapshot.firms]; firms[10]={...supplier,sealed:raw};
  const unknown=draw({...snapshot,firms});
  assert.match(unknown[0].contents.join('\n'),/营业状态暂未核实/);
  assert.doesNotMatch(unknown[0].contents.join('\n'),/供应单位营业中/);
  assert.deepEqual(unknown.slice(1).map(x=>[x.text,x.actions.map(a=>[a.text,a.disabled])]),
   draw(snapshot).slice(1).map(x=>[x.text,x.actions.map(a=>[a.text,a.disabled])]));
 }
});

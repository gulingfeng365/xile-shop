import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from './model.mjs';
import {runErrands} from './daybook.mjs';
import {identity,locate,routinePhase} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const day=86400000,midnight=day-28800000,actor=identity('civic-145');
const mapped=actor.city*12+6,room='district-'+actor.city+'-6:1';
const before=midnight+1;
const until=()=>{
 for(let t=before;t<before+day;t+=50000){
  const now=routinePhase(actor,t);
  if(now.index===3&&routinePhase(actor,t-50000).index===2)return t-1;
 }
 assert.fail('roster has no actual bakery arrival');
};
const at=until();
function setup(){
 const s=create(at-1);
 for(const [index,n] of s.npcs.entries())if(index!==actor.index)delete n.plan;
 const f=s.firms[mapped],cheaper={...f,name:'西街廉价食铺',cash:1000,stock:20};
 s.firms.push(cheaper);
 return {s,f,cheaper,n:s.npcs[actor.index]};
}
const quote=f=>f.name==='西街廉价食铺'?1:8;
const advance=(s,start,end)=>runErrands(s,start,end,quote);

test('existing NPC walks to the mapped bakery and only that bakery gets the payment and inventory change',()=>{
 const {s,f,cheaper,n}=setup(),w=expand(region(simulate(0)),0,()=>{});
 const crew=view(s,'guest').firms;
 assert.equal(locate(w,actor,at-1,crew).room,'street');
 assert.equal(locate(w,actor,at,crew).room,room);
 assert.equal(w.venues.get(room.split(':')[0])?.use,'retail');
 const funds=n.funds,cash=f.cash,stock=f.stock;
 assert.equal(advance(s,at-500,at-1),false);
 assert.equal(n.funds,funds);
 assert.equal(advance(s,at-1,at+1),true);
 assert.equal(n.funds,funds-8);assert.equal(f.cash,cash+8);assert.equal(f.stock,stock-1);
 assert.deepEqual(n.receipt,{at,price:8,place:f.name,sector:6});
 assert.equal(cheaper.cash,1000);assert.equal(cheaper.stock,20);
 assert.equal(advance(s,at-1,at+1),false,'replaying the arrival must not charge again');
 assert.equal(n.funds,funds-8);assert.equal(f.stock,stock-1);
});

test('a closed or empty place does not buy dinner at a cheaper building the NPC never entered',()=>{
 for(const reason of ['closed','sealed','empty']){
  const {s,f,cheaper,n}=setup();
  if(reason==='closed')f.open=false;
  if(reason==='sealed')f.sealed=2;
  if(reason==='empty')f.stock=0;
  const money=n.funds,stock=f.stock,cash=f.cash;
  assert.equal(advance(s,at-1,at+1),false);
  assert.equal(n.funds,money);assert.equal(n.receipt,undefined);
  assert.equal(f.cash,cash);assert.equal(f.stock,stock);
  assert.equal(cheaper.cash,1000);assert.equal(cheaper.stock,20);
 }
});

import {cartOverlap} from '../site/city2d-stalls.js';
import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {capitals} from '../site/city2d-cities.js';
import {act,create,view,quote} from '../development/society/model.mjs';
import {streetSales} from '../development/society/stalls.mjs';
const test=national?run:run.skip;
test('two players and one local customer settle inventory and takings in each of 63 cities',()=>{
 const s=create(0);
 for(const {i,j,city} of capitals){
  const spot={room:'street',x:i*840+300,y:j*720+200};
  const seller='seller'+city,buyer='buyer'+city,firm=city*12+6;
  const go=(id,op,fields={},at=spot)=>act(s,id,{type:'stall',op,...fields},null,at);
  for(let k=0;k<4;k++)act(s,seller,{type:'shop',firm,price:quote(s.firms[firm])});
  const args={item:6,price:20,amount:3};
  assert.throws(()=>go(seller,'open',args,{...spot,room:'shop:1'}));
  assert.throws(()=>go(seller,'open',{...args,amount:10}));
  go(seller,'open',args);
  const p=s.people[seller],q=p.stall;
  assert.equal(q.city,city);
  assert.equal(p.bag[6],1);
  const {number}=q,order={number,price:20};
  assert.throws(()=>go(buyer,'buy',order,{...spot,x:spot.x+151}));
  assert.throws(()=>go(seller,'buy',order));
  assert.throws(()=>go(buyer,'buy',{number,price:1}));
  assert.equal(go(buyer,'buy',order),-20);
  assert.equal(s.people[buyer].bag[6],1);
  assert.throws(()=>go(buyer,'collect',order));
  const before=s.npcs.reduce((sum,n)=>sum+n.funds,0);
  streetSales(s);
  assert.equal(s.npcs.reduce((sum,n)=>sum+n.funds,0),before-20);
  assert.equal(q.till,40);assert.equal(q.left,1);
  assert.equal(view(s,buyer,[city]).stalls[0].till,undefined);
  assert.equal(go(seller,'collect',order),40);
  assert.equal(go(seller,'collect',order),0);
  go(seller,'restock',order);
  assert.equal(go(seller,'close',order),0);
  assert.equal(p.bag[6],2);
  assert.throws(()=>go(buyer,'buy',order))
 }
});
test('only a foreground cart overlapping a pedestrian fades',()=>{
 assert.equal(cartOverlap(null),false);
 for(const dx of [-42,0,42])assert(cartOverlap({dx,dy:22}));
 for(const [dx,dy] of [[0,-3],[0,54],[52,4],[-44,25]])assert(!cartOverlap({dx,dy}))
});

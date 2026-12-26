import test from 'node:test';
import assert from 'node:assert/strict';
import {crops,farmSeedSource} from '../site/city2d-farm-crops.js';
import {farmTrade} from '../development/society/world63-farm-trade.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const units=f=>f.stock*5+(f.farmSeeds??0)+Object.values(f.farmProduce??{}).reduce((a,b)=>a+b,0);
const firm=(city,inventory)=>({city,sector:10,cash:6000,open:true,stock:0,farmProduce:inventory});
function order(f,p,c,details={},now=0){
 const city=f.city,firms=[];
 firms[city*12+10]=f;
 return farmTrade({now,firms},p,{type:'produce',op:'plant',source:'farm',slot:0,revision:p.farmRevision??0,city,item:c.name,price:c.cost,...details},
  {room:'district-'+city+'-10:1',x:420,y:250},check);
}

test('all cities and crop pairs conserve portions and bank cash when wholesale stock is empty',()=>{
 for(let city=0;city<63;city++)for(const from of crops)for(const c of crops){
  const f=firm(city,{[from.name]:5}),p={};
  const supply=farmSeedSource(f,c.name);
  assert.equal(supply.kind,from===c?'same':'reserve');
  const [paid]=order(f,p,c,{reserve:'untrusted',quantity:999});
  assert.equal(units(f),4);assert.equal(f.cash+paid,6000);
  const lot=p.farmBeds[0];
  assert.equal(lot.item,c.name);assert.equal(lot.city,city);
  assert.equal(order(f,p,c,{op:'reap',batch:lot.batch},lot.readyAt)[0],0);
  const qty=c.yieldUnits;
  const [gross]=order(f,p,c,{op:'deliver',price:c.bid,expected:qty,quantity:qty},lot.readyAt);
  assert.equal(f.cash+paid+gross,6000);assert.equal(units(f),4+qty);
  assert.equal(p.basket[c.name],0);
 }
});

test('no mixing partial crates, unknown inventory or invalid counts, no mutation on rejection',()=>{
 const c=crops[0];
 for(const x of [0,4,-1,5.1,'6',Infinity,NaN,Number.MAX_SAFE_INTEGER+1]){
  const f=firm(1,{苹果:x,黄豆:4,未知:55}),p={};
  const copy=structuredClone(f);
  assert.equal(farmSeedSource(f,c.name),null);
  assert.throws(()=>order(f,p,c),/缺少种苗/);
  assert.deepEqual(f,copy);assert.deepEqual(p,{});
 }
});

test('same-item, loose and wholesale units precede reserve crates and stale orders cannot consume them',()=>{
 const f=firm(2,{小白菜:1,油菜:5,糯米:10}),c=crops[0],p={};
 f.stock=1;f.farmSeeds=1;
 const spend=kind=>{
  assert.equal(farmSeedSource(f,c.name).kind,kind);
  const before=units(f);
  order(f,{},c);
  assert.equal(units(f),before-1);
 };
 spend('same');spend('loose');spend('wholesale');
 for(let n=0;n<4;n++)spend('loose');
 assert.deepEqual(farmSeedSource(f,c.name),{kind:'reserve',item:'糯米'});
 const copy=structuredClone(f);
 assert.throws(()=>order(f,p,c,{price:0}));assert.throws(()=>order(f,p,c,{revision:1}));
 assert.deepEqual(f,copy);
 spend('reserve');
 assert.equal(f.farmProduce.糯米,5);assert.equal(f.farmProduce.油菜,5);
 for(let i=0;i<4;i++)spend('loose');
 assert.deepEqual(farmSeedSource(f,c.name),{kind:'reserve',item:'油菜'});
});

test('serialized last-crate demand from six characters can consume five portions at most',()=>{
 const f=firm(3,{番茄:5}),c=crops[6];
 for(let i=0;i<5;i++)order(f,{},c);
 assert.equal(units(f),0);
 assert.throws(()=>order(f,{},c),/缺少种苗/);
 assert.equal(f.cash,6000+5*c.cost);
});

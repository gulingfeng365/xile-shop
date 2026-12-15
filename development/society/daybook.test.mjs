import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,create,view} from './model.mjs';
import {planDay} from './daybook.mjs';
import {identity,locate,second} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';

const money=s=>s.treasury+s.firms.reduce((n,f)=>n+f.cash,0)+s.npcs.reduce((n,p)=>n+p.funds,0);
test('Sparse and continuous advancement settle the same retail visits, once per shift',()=>{
 const a=create(0),b=create(0),funds=money(a);
 advance(a,210*second);
 for(let i=1;i<=210;i++)advance(b,i*second);
 const f=a.firms[6];
 assert.equal(f.stock,7);
 assert.equal(f.cash,6000+f.lastReceipt.price);
 assert.deepEqual(a.firms,b.firms);
 assert.deepEqual(a.npcs,b.npcs);
 assert.equal(money(a),funds);
 assert.equal(money(b),funds);
 advance(b,210*second);
 assert.equal(b.firms[6].stock,7);
});
test('Out of stock and closed stores cannot silently charge the town',()=>{
 const s=create(0);
 s.firms[6].stock=0;s.firms[18].open=false;s.firms[30].sealed=2;
 advance(s,220*second);
 for(const i of [6,18,30])assert.equal(s.firms[i].lastReceipt,undefined);
});
test('Health affects the next visit and a clinic charges for care only upon arrival',()=>{
 const s=create(0),map=expand(region(simulate(0)),0,()=>{});
 const person=identity('civic-1');
 const n=s.npcs[person.index];n.health=48;
 delete n.plan;
 planDay(s,s.now);
 assert.equal(n.plan.visit,'clinic');
 const at=now=>locate(map,person,now*second,view(s,'guest').firms);
 assert.equal(at(245).destination,'喜乐城中心医院');
 advance(s,280*second);
 assert.equal(at(280).room,'district-0-4:1');
 assert.equal(s.firms[4].lastReceipt.name,person.name);
 assert.equal(n.health,83);
 assert.equal(s.firms[4].stock,7);
 assert.equal(s.firms[4].cash,6012);
});

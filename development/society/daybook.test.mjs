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
test('A worker meets the same relative as in contacts, or leaves a note if they are away',()=>{
 const s=create(0),map=expand(region(simulate(0)),0,()=>{});
 // Slot 1 visits slot 0 while slot 0 is working, then slot 0 visits slot 1 at home.
 advance(s,280*second);
 assert.equal(s.npcs[1].familyVisit.met,false);
 assert.match(s.npcs[0].memory,/便条/);
 advance(s,570*second);
 const firms=view(s,'visitor').firms;
 const a=locate(map,identity('civic-0'),s.now,firms);
 const b=locate(map,identity('civic-1'),s.now,firms);
 assert.equal(a.activity,'和家人聊天');
 assert.equal(a.room,b.room);
 assert.notEqual(a.room,'street');
 assert.ok(a.destination.includes(b.name));
 assert.equal(s.npcs[0].familyVisit.met,true);
 assert.ok(a.reply.includes(b.name));
 const before=s.npcs[1].energy;
 advance(s,571*second);
 assert.equal(s.npcs[1].energy,before);
});

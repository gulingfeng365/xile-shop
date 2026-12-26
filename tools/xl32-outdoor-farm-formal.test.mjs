import assert from 'node:assert/strict';
import test from 'node:test';
import {farmTrade} from '../development/society/world63-farm-trade.mjs';
import {outdoorFarm,farmLotSite} from '../site/city2d-farm-crops.js';

test('outdoor field is real, location-bound and shares existing farm inventory, receipts and legacy indoor lots',()=>{
 const now=1710000000000,firm={city:0,sector:10,open:true,sealed:false,cash:100,stock:1};
 const s={now,firms:[...Array(10),firm]},p={basket:{苹果:2}};
 const at={room:'street',x:7893290,y:8350986},desk={room:'district-0-10:1',x:420,y:250};
 const check=(b,t)=>{if(!b)throw Error(t)};
 const cmd={type:'produce',op:'plant',city:0,item:'苹果',source:'basket',price:0,expected:2,revision:0,slot:0,site:outdoorFarm.id};
 const deny=(a,spot)=>{
  const before=structuredClone({p,firm});assert.throws(()=>farmTrade(s,p,a,spot,check));assert.deepEqual({p,firm},before);
 };
 deny(cmd,desk);deny(cmd,{...at,vehicle:true});deny(cmd,{...at,x:at.x+500});deny({...cmd,source:'farm',price:9},at);deny({...cmd,site:'fake'},at);
 assert.equal(farmTrade(s,p,cmd,at,check)[0],0);
 assert.equal(p.basket.苹果,1);assert.equal(p.farmBeds[0].site,outdoorFarm.id);assert.equal(firm.cash,100);
 const harvest={type:'produce',op:'reap',city:0,item:'苹果',slot:0,revision:1,batch:1,site:outdoorFarm.id};
 deny(harvest,at);s.now+=60*60000;deny({...harvest,site:undefined},desk);deny(harvest,desk);
 assert.equal(farmTrade(s,p,harvest,at,check)[0],0);
 assert.equal(p.basket.苹果,6);assert.equal(p.farmBeds[0],undefined);assert.equal(p.farmRevision,2);
 deny(harvest,at);
 const legacy={...cmd,slot:1,revision:2,expected:6,site:undefined};
 farmTrade(s,p,legacy,desk,check);
 assert.equal(farmLotSite(p.farmBeds[1]),'indoor');assert.equal(p.farmBeds[1].site,undefined);
 s.now+=60*60000;assert.equal(farmTrade(s,p,{...harvest,slot:1,batch:3,revision:3,site:undefined},desk,check)[0],0);
});

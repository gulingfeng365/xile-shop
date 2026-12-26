import test from 'node:test';
import assert from 'node:assert/strict';
import {homeTerm,homeMarketView,homeInventory,homeQuote,settleHome} from '../development/society/home-market.mjs';
import {wards} from '../site/city2d-atlas.js';

function state(){
 const firms=[];
 for(const {city} of wards)firms[city*12+9]={open:true,cash:100000};
 return {tick:12,people:{a:{},b:{}},firms}
}
function offer(s,id,unit,op){
 const {quotes,revision}=homeMarketView(s,id);
 const [,rent,buy]=quotes.find(([n])=>n===unit);
 return {type:'homeMarket',unit,op,price:op==='rent'?rent:buy,revision}
}
function reject(s,id,proposal){
 const before=JSON.stringify(s);assert.throws(()=>settleHome(s,id,proposal));assert.equal(JSON.stringify(s),before)
}
test('each apartment has a positive integral price and a single vendor',()=>{
 const s=state(),all=homeMarketView(s,'a');
 assert.equal(all.quotes.length,wards.length);
 const values=new Set();
 for(const [unit,rent,buy] of all.quotes){
  assert.ok(Number.isSafeInteger(rent)&&rent>0&&buy===rent*120);
  assert.ok(s.firms[wards[unit].city*12+9]);values.add(rent)
 }
 assert.ok(values.size>1)
});
test('rent and purchase are exclusive, expire exactly at the lease boundary and cannot be replayed',()=>{
 const s=state(),a=offer(s,'a',0,'rent'),b=offer(s,'b',0,'buy');
 const old=s.firms[9].cash;
 const [delta]=settleHome(s,'a',a);
 assert.equal(delta,-a.price);assert.equal(s.firms[9].cash,old-delta);
 s.tick+=homeTerm-1;
 reject(s,'b',b);reject(s,'a',a);
 s.tick++;
 reject(s,'a',a);
 assert.equal(homeInventory(s).occupied.size,0);
 settleHome(s,'b',b);
 assert.equal(s.people.b.homeTitle.unit,0);reject(s,'a',{...a,revision:1})
});
test('repurchase never pays twice, including after resale of the same unit',()=>{
 const s=state(),start=s.firms[9].cash,buy=offer(s,'a',1,'buy');
 const [out]=settleHome(s,'a',buy);
 const {sale,revision}=homeMarketView(s,'a');
 const sell={type:'homeMarket',op:'sell',revision,...sale};
 reject(s,'b',sell);reject(s,'a',{...sell,serial:12});reject(s,'a',{...sell,price:1});
 const [income]=settleHome(s,'a',sell);
 assert.ok(income>0&&income< -out);assert.equal(start,s.firms[9].cash+out+income);
 reject(s,'a',sell);settleHome(s,'a',offer(s,'a',1,'buy'));
 reject(s,'a',sell);assert.equal(s.people.a.homeTitle.serial,3)
});
test('no update on stale quote, malformed input, closed company, or insufficient corporate cash',()=>{
 const s=state(),a=offer(s,'a',0,'buy');
 for(const diff of [{price:1},{revision:-1},{unit:1.25},{unit:-1},{unit:wards.length},{op:'free'}])reject(s,'a',{...a,...diff});
 s.firms[9].sealed=true;reject(s,'a',a);s.firms[9].sealed=false;
 settleHome(s,'a',a);const {sale,revision}=homeMarketView(s,'a');
 s.firms[9].cash=0;reject(s,'a',{type:'homeMarket',op:'sell',revision,...sale})
});
test('demand applies only in the target city and the server rejects stale prices',()=>{
 const s=state(),offerBefore=offer(s,'a',0,'rent'),other=homeQuote(30,new Map());
 for(let u=1;u<=3;u++)s.people['actor'+u]={lease:{unit:u,until:100}};
 const current=homeInventory(s);
 assert.ok(homeQuote(0,current.demand).rent>offerBefore.price);
 assert.equal(homeQuote(30,current.demand).rent,other.rent);
 reject(s,'a',offerBefore);
 s.people.x={homeTitle:{unit:2}};
 assert.throws(()=>homeInventory(s))
});

import {communityAction} from '../development/society/community.mjs';
import {perform} from '../development/society/life.mjs';
import {apartment} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';
const check=(ok,why)=>assert.ok(ok,why);
test('owner can offer a local room, with resale blocked only until the promised shift',()=>{
 const s=state(),p=s.people.a;
 p.energy=50;p.lease={until:s.tick,unit:30,city:1};
 settleHome(s,'a',offer(s,'a',0,'buy'));
 assert.equal(p.lease,undefined);
 const act=a=>communityAction(s,'a',p,a,{check,log:()=>{}});
 act({type:'organize',kind:'shelter',city:0});
 const x=s.projects[0];
 x.city=1;
 assert.throws(()=>act({type:'openRoom',project:x.id}));
 x.city=0;
 act({type:'openRoom',project:x.id});
 assert.equal(x.progress,3);
 const {sale,revision}=homeMarketView(s,'a');
 const sell={type:'homeMarket',op:'sell',revision,...sale};
 reject(s,'a',sell);
 s.tick=x.due;
 settleHome(s,'a',sell);
 assert.equal(p.homeTitle,undefined)
});
test('family visits follow current title and stop after resale',{skip:!national},()=>{
 const s=state(),p=s.people.a;
 s.now=3600000;
 settleHome(s,'a',offer(s,'a',0,'buy'));
 const run=(op,unit,index=0)=>perform(s,p,{op,index,day:0},{room:apartment(unit).id+':1'},check);
 run('call',0);
 assert.throws(()=>run('visit',1));
 run('visit',0);
 assert.equal(p.daily.familyHelp.city,0);
 const {sale,revision}=homeMarketView(s,'a');
 settleHome(s,'a',{type:'homeMarket',op:'sell',revision,...sale});
 run('call',0,1);
 assert.throws(()=>run('visit',0,1))
});

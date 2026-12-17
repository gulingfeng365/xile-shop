import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import {processWorld} from '../../society/worker.mjs';
import {readState,writeState} from '../../society/storage.mjs';
import {streetSales} from '../../society/stalls.mjs';
import {capitals} from '../../../site/city2d-cities.js';
import {national,streetTop} from '../../../site/city2d-grid.js';

(national?test:test.skip)('NPCs compare same-block meal stalls and conserve stocks and funds through persistence and collection',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50});
 const costly=await guest(env.db),cheap=await guest(env.db),distant=await guest(env.db);
 const {i,j,city}=capitals[0],firm=city*12+6,x=i*840+300,y=streetTop(j)+200;
 const receipt=(a,request,cmd)=>processWorld(env,a.id,{request,...cmd});
 const position=env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)');
 const open=async(a,key,dx,price)=>{
  const before=await processWorld(env,a.id);
  const stocked=await receipt(a,key+'-stock',{type:'shop',firm,price:before.firms[firm].price});
  position.run(a.id,key,'street',x+dx,y,0,Date.now());
  const listed=await receipt(a,key+'-open',{type:'stall',op:'open',item:6,price,amount:1});
  return {deposit:stocked.account.deposit,number:listed.me.stall.number,dx};
 };
 const A=await open(costly,'npc-market-costlier',0,14);
 const B=await open(cheap,'npc-market-cheaper',150,8);
 const C=await open(distant,'npc-market-distant',840,5);
 const before=await readState(env.XILE_DB),s=before.state;
 const buyers=s.npcs.slice(city*60,city*60+60);
 for(const n of buyers){n.energy=100;n.funds=50}
 buyers[0].energy=55;
 buyers[1].energy=55;buyers[1].funds=5; // not enough for either same-block quote
 buyers[2].energy=85;
 buyers[3].energy=76;
 const sum=()=>buyers.reduce((v,n)=>v+n.funds,0);
 const initial=sum(),balances=buyers.map(n=>n.funds);
 streetSales(s);
 const slots=[costly,cheap,distant].map(a=>s.people[a.id].stall);
 assert.deepEqual(slots.map(q=>[q.left,q.till,q.sold]),[[0,14,1],[0,8,1],[0,5,1]]);
 assert.equal(initial-sum(),slots.reduce((v,q)=>v+q.till,0));
 assert.deepEqual(buyers.map((n,i)=>balances[i]-n.funds).filter(Boolean).sort((a,b)=>a-b),[5,8,14]);
 assert.equal(buyers.slice(4).every(n=>n.funds===50),true);
 assert(buyers[1].funds>=0);
 assert.equal(buyers.filter(n=>n.stallVisit===s.tick).length,3);
 const afterSales=sum();
 streetSales(s);
 assert.equal(sum(),afterSales);
 const version=before.version+1;
 await env.XILE_DB.batch([
  env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','npc-market-fixture','fixture',0,version,worldMs),
  ...writeState(env.XILE_DB,s,version,before.previous)
 ]);
 const persisted=(await readState(env.XILE_DB)).state;
 assert.deepEqual([costly,cheap,distant].map(a=>persisted.people[a.id].stall.till),[14,8,5]);
 for(const [who,slot,key,amount] of [[costly,A,'costlier',14],[cheap,B,'cheaper',8],[distant,C,'distant',5]]){
  position.run(who.id,key,'street',x+slot.dx,y,0,Date.now());
  const collect={type:'stall',op:'collect',number:slot.number};
  const settled=await receipt(who,'npc-market-pay-'+key,collect);
  assert.equal(settled.account.deposit,slot.deposit+amount);
  assert.equal(settled.me.stall.till,0);
  assert.equal((await receipt(who,'npc-market-pay-'+key,collect)).replay,true);
 }
});

(national?test:test.skip)('scarce shared demand goes to a cheaper same-block stall and never creates a satiated purchase',()=>{
 const sellers=[{stall:{number:1,city:0,x:300,y:200,item:6,price:14,left:2,till:0,sold:0}},
  {stall:{number:2,city:0,x:450,y:200,item:6,price:8,left:1,till:0,sold:0}},
  {stall:{number:3,city:0,x:1140,y:200,item:6,price:5,left:1,till:0,sold:0}}];
 const buyers=Array.from({length:60},()=>({funds:30,energy:100}));
 buyers[2].energy=65;
 const s={tick:0,people:Object.fromEntries(sellers.map((p,i)=>[i,p])),npcs:buyers,firms:{6:{open:true,stock:5}}};
 streetSales(s);
 assert.deepEqual(sellers.map(p=>[p.stall.left,p.stall.till]),[[2,0],[0,8],[1,0]]);
 assert.equal(buyers[2].funds,22);
 assert.equal(buyers[2].energy,85);
 assert.equal(buyers.filter(n=>n.funds<30).length,1);
 streetSales(s);
 assert.deepEqual(sellers.map(p=>p.stall.till),[0,8,0]);
});

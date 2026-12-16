import {qualify} from './test-applicant.mjs';
// Real-time exercise of an isolated society. No network requests or real accounts.
// node development/society/soak.mjs [seconds]
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';
import {shiftMs,baseFirms} from '../../site/city2d-jobs.js';
import {setTimeout as sleep} from 'node:timers/promises';
const duration=Number(process.argv[2]||7200)*1000;
const env=sandbox(),db=env.db;
const [worker,seller,buyer,official,officer]=await Promise.all(Array.from({length:5},async()=> (await guest(db)).id));
const start=Date.now(),summary={wages:0,sales:0,checks:0};
const go=(uid,type,params={})=>processWorld(env,uid,{request:crypto.randomUUID(),type,...params});
async function audit(){
 const {state:s,version}=await readState(env.XILE_DB);
 const total=s.treasury+s.npcs.reduce((n,p)=>n+p.funds,0)+s.firms.reduce((n,f)=>n+f.cash,0)+
  Object.values(s.people).reduce((n,p)=>n+(p.work?.escrow||0),0)+
  db.prepare('SELECT SUM(deposit) n FROM bank_accounts').get().n;
 summary.total??=total;
 assert.equal(total,summary.total,'funds conserved including payroll escrow');
 assert.ok(s.firms.every(f=>f.stock>=0&&f.cash>=0));
 summary.checks++;
 return {seconds:Math.round((Date.now()-start)/1000),version,tick:s.tick,received:s.firms[6].received||0,...summary}
}
for(const [id,firm,role] of [[worker,0,1],[official,2,3],[officer,1,0]]){
 const v=await processWorld(env,id,null);
 await qualify(v,(type,a)=>go(id,type,a),firm,role)
}
await go(worker,'apply',{firm:0,role:1});
await go(seller,'found',{name:'银杏夜校食堂',city:0,sector:6});
await go(seller,'contract',{firm:baseFirms,source:19});
await go(official,'apply',{firm:2,role:3});
await go(officer,'apply',{firm:1,role:0});
console.log(await audit());
let lastTick=-1;
while(Date.now()-start<duration){
 let v=await processWorld(env,worker);
 if(v.me.work)v=await go(worker,'pulse');
 if(v.me.work?.elapsed===shiftMs&&v.me.work.done){
  const pay={type:'pay',request:crypto.randomUUID()};
  await processWorld(env,worker,pay);
  v=await processWorld(env,worker,pay);
  assert.ok(v.replay);summary.wages++;
 }
 if(!v.me.work&&v.me.energy<10)v=await go(worker,'clinic',{firm:4});
 if(!v.me.work)v=await go(worker,'start');
 if(!v.me.work.done&&v.firms[11].stock)await go(worker,'duty');
 if(v.tick!==lastTick){
  lastTick=v.tick;
  const f=v.firms[30];
  if(f.stock){
   await go(seller,'shop',{firm:30,price:f.price});
   const offer=(await go(seller,'sell',{item:6,price:23})).me.offer;
   await go(buyer,'purchase',{sale:offer.id,price:23});
   summary.sales++;
  }
  if(v.tick===2)await go(buyer,'complain',{firm:baseFirms});
  if(v.tick===5){
   const record=(await processWorld(env,officer)).cases[0];
   assert.ok(!record.reply);
   await go(officer,'retain',{caseId:record.id});
   await go(officer,'reply',{caseId:record.id,choice:'通知老板'});
   await go(seller,'appeal',{caseId:record.id,lawyer:true});
   await go(official,'audit',{caseId:record.id});
  }
  console.log(JSON.stringify(await audit()))
 }
 await audit();
 await sleep(Math.min(6000,Math.max(0,duration-Date.now()+start)))
}
console.log('DONE',JSON.stringify(await audit()));
db.close()

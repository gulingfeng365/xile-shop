// Real 50x clock, no artificial jumps. Separate SQLite world per invocation.
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';
import {industries,shiftMs} from '../../site/city2d-jobs.js';
import {tagChoices} from '../../site/city2d-trades.js';
const env=sandbox(),users=await Promise.all(Array.from({length:6},async()=> (await guest(env.db)).id));
const start=Date.now(),seen=new Set();
const post=(i,type,args={})=>processWorld(env,users[i],{type,request:crypto.randomUUID(),...args});
let total,paid=0,expired=0,rests=0;
const recovery=process.argv.includes('--rest');
if(recovery)for(let i=0;i<6;i++)await post(i,'lease',{unit:i%3*30+Math.floor(i/3)});
async function audit(){
 const {state:s}=await readState(env.XILE_DB);
 const sum=s.treasury+s.npcs.reduce((t,n)=>t+n.funds,0)+s.firms.reduce((t,f)=>t+f.cash,0)+env.db.prepare('SELECT SUM(deposit) n FROM bank_accounts').get().n;
 total??=sum;assert.equal(sum,total);
 assert.ok(s.firms.every(f=>f.stock>=0&&f.cash>=0));
 const packages=Object.values(s.people).flatMap(p=>p.trade?[p.trade.number]:[]);
 assert.deepEqual(packages.sort(),s.firms.flatMap(f=>f.packageNo?[f.packageNo]:[]).sort());
 return s.tick
}
const cycles=Number(process.argv[2]||22);
for(let round=0;round<cycles;round++){
 const before=await processWorld(env,users[0]);
 await audit();
 if(round>=2&&!(round%2))assert.ok(!before.me.trade);
 const entries=[];
 for(let i=0;i<6;i++){
  const city=i%3,sector=(round+Math.floor(i/3)*6)%12,source=city*12+sector;
  const view=await processWorld(env,users[i]);
  if(view.me.trade)continue;
  if(recovery&&view.me.energy<=55){
   const rested=await post(i,'rest');
   assert.equal(rested.me.energy,view.me.energy+30);rests++
  }
  if(!view.firms[source].stock||!view.firms[source].open)continue;
  let q;
  try{q=(await post(i,'takeTrade',{resident:source*5+round%5,cross:!!(round%2)})).me.trade}
  catch(e){if(/仓库已满|暂停营业|预算不足|刚被领走|请先吃饭或休息/.test(e.message))continue;throw e}
  if(i===0&&!(round%2)){expired++;continue}
  if(i===5&&round%4===0){await post(i,'cancelTrade',{number:q.number});continue}
  entries.push({i,q});seen.add(sector)
 }
 await pause(4400);
 for(const {i,q} of entries){
  const tag=tagChoices(q).indexOf(industries[q.source%12].product);
  assert.ok(tag>=0);
  const v=await post(i,'packTrade',{number:q.number,tag});
  assert.equal(v.me.trade.stage,'carry')
 }
 await pause(round%2?28400:8400);
 for(const {i,q} of entries){
  const cmd={type:'deliverTrade',request:crypto.randomUUID(),number:q.number,target:q.target};
  const v=await processWorld(env,users[i],cmd);
  assert.ok(!v.me.trade);
  const repeat=await processWorld(env,users[i],cmd);
  assert.ok(repeat.replay);assert.deepEqual(v.account,repeat.account);paid++
 }
 const tick=await audit();
 console.log(JSON.stringify({round,tick,seconds:Math.floor((Date.now()-start)/1000),paid,expired,rests,industries:seen.size,total}));
 const now=(await processWorld(env,users[0])).now;
 await pause(Math.max(0,((tick+1)*shiftMs-now)/50+550))
}
await processWorld(env,users[0]);await audit();
assert.equal(seen.size,12);assert.ok(paid>30);if(recovery)assert.ok(rests>=6);
console.log('Complete',paid,'orders in',(Date.now()-start)/1000,'seconds')

// Exercise 60 occupations through real appointments and full-length shifts.
// No clock edits, production requests, administrative writes or preset XP.
// Four groups of ten shifts take a little over 3h12m at the normal 50x rate.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {address,industries,shiftMs} from '../../site/city2d-jobs.js';
import {sandbox,guest} from './preview.mjs';
import {presence} from './presence.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';

// Optionally run a single group in an independent world. Each group still
// starts at zero experience and has to work all ten full shifts.
const groups=process.argv.length>2?[Number(process.argv[2])]:[0,1,2,3];
assert.ok(groups.every(g=>Number.isInteger(g)&&g>=0&&g<4));
const env=sandbox(),start=Date.now(),workers=[],completed=new Set();
for(let i=0;i<3;i++)workers.push((await guest(env.db)).id);
let capital,wages=0,checks=0,production=0,maintenance=0;
const seconds=()=>Math.round((Date.now()-start)/1000);
const send=(id,type,extra={})=>processWorld(env,id,{type,request:crypto.randomUUID(),...extra});
async function audit(){
 const {state:s}=await readState(env.XILE_DB);
 const total=s.treasury+s.npcs.reduce((n,p)=>n+p.funds,0)+s.firms.reduce((n,f)=>n+f.cash,0)+
  Object.values(s.people).reduce((n,p)=>n+(p.work?.escrow||0),0)+
  env.db.prepare('SELECT SUM(deposit) n FROM bank_accounts').get().n;
 capital??=total;
 assert.equal(total,capital);
 assert.ok(s.firms.every(f=>f.cash>=0&&f.stock>=0));
 checks++;
}
async function begin(city,sector,turn){
 const id=workers[city],firm=12*city+sector;
 const spot={room:address(city,sector).id+':1',x:420,y:480};
 let v=await processWorld(env,id);
 const xp=v.me.xp[firm]||0;
 assert.equal(xp,turn);
 const jobs=industries[sector].jobs;
 const role=Math.min(turn,jobs.findLastIndex(j=>j.requires<=xp));
 if(v.me.firm!==firm||v.me.role!==role)v=await send(id,'apply',{firm,role});
 if(v.me.energy<30){
  const clinic=v.firms.findIndex(f=>f.sector===4&&f.open&&!f.sealed&&f.stock>0);
  if(clinic>=0)v=await send(id,'clinic',{firm:clinic});
  else{
   const shop=v.firms.findIndex(f=>f.sector===6&&f.open&&!f.sealed&&f.stock>0);
   assert.ok(shop>=0,'No available meal or clinic');
   await send(id,'shop',{firm:shop,price:v.firms[shop].price});
   v=await send(id,'eat');
  }
 }
 await presence(env.XILE_DB,id,spot,Date.now(),v.now);
 v=await send(id,'start');
 assert.equal(v.me.work.offSite,false);
 if(v.firms[firm].supplied){await send(id,'duty');production++}
 else{await send(id,'backup');maintenance++}
 return {id,firm,sector,role,spot,xp,job:jobs[role]};
}
async function finish(p){
 const v=await send(p.id,'pulse');
 if(v.me.work.elapsed<shiftMs)return false;
 const receipt={type:'pay',request:crypto.randomUUID()};
 const paid=await processWorld(env,p.id,receipt);
 const repeat=await processWorld(env,p.id,receipt);
 assert.ok(repeat.replay);
 assert.equal(paid.me.xp[p.firm],p.xp+1);
 assert.equal(paid.account.deposit,v.account.deposit+p.job.pay);
 assert.equal(repeat.account.deposit,paid.account.deposit);
 completed.add(p.sector+':'+p.role);wages++;
 return true;
}
for(const group of groups)for(let turn=0;turn<10;turn++){
 const team=[];
 for(let city=0;city<3;city++)team.push(await begin(city,group*3+city,turn));
 const pending=new Set(team);
 await audit();
 console.log(JSON.stringify({seconds:seconds(),group,turn,titles:team.map(p=>p.job.title),checks,wages,occupations:completed.size,capital}));
 while(pending.size){
  await sleep(3000);
  const {worldMs}=await (await env.WORLD_CLOCK.fetch()).json();
  for(const p of pending){
   await presence(env.XILE_DB,p.id,p.spot,Date.now(),worldMs);
   if(await finish(p))pending.delete(p);
  }
  await audit();
 }
}
assert.equal(completed.size,15*groups.length);
assert.equal(wages,30*groups.length);
console.log('DONE',JSON.stringify({seconds:seconds(),checks,wages,production,maintenance,occupations:completed.size,capital}));
env.db.close();

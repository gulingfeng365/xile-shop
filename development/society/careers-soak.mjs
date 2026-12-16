import {qualify} from './test-applicant.mjs';
// Live-clock progression through each profession. No injected experience or pay.
// All deposits stay in this local in-memory SQLite database.
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {readState} from './storage.mjs';
import {industries,shiftMs} from '../../site/city2d-jobs.js';
const env=sandbox(),{db}=env,start=Date.now(),rounds=Number(process.argv[2]||21);
const squad=[];
for(let i=0;i<12;i++){
 const {id}=await guest(db);
 squad.push({id,firm:i+(i%3)*12,sector:i,wallet:2000,roles:new Set()})
}
const go=async(p,type,args={})=>{
 const v=await processWorld(env,p.id,type?{type,request:crypto.randomUUID(),...args}:null);
 if(type==='lease')p.wallet-=60;
 if(type==='pay')p.wallet+=industries[p.sector].jobs[p.role].pay;
 assert.equal(v.account.deposit,p.wallet);
 return v
};
async function balance(){
 const {state:s}=await readState(env.XILE_DB);
 const amount=s.treasury+s.firms.reduce((n,f)=>n+f.cash,0)+s.npcs.reduce((n,p)=>n+p.funds,0)
 +Object.values(s.people).reduce((n,p)=>n+(p.work?.escrow||0),0)+squad.reduce((n,p)=>n+p.wallet,0);
 assert.equal(amount,594720);
 return amount
}
for(let round=0;round<rounds;round++){
 for(const p of squad){
  const v=await go(p),jobs=industries[p.sector].jobs;
  const role=jobs.findIndex((j,i)=>!p.roles.has(i)&&j.requires<=round);
  if(role!==-1){
   await qualify(v,(type,args)=>go(p,type,args),p.firm,role);
   p.role=role;await go(p,'apply',{firm:p.firm,role})
  }
  if(round===0)await go(p,'lease',{unit:Math.floor(p.firm/12)*30+p.sector});
  if(v.me.energy<10)await go(p,'rest');
  const shift=await go(p,'start');await go(p,shift.firms[p.firm].supplied?'duty':'backup');p.done=false;
 }
 const since=Date.now();
 while(squad.some(p=>!p.done)){
  await wait(5500);
  for(const p of squad)if(!p.done){
   const v=await go(p,'pulse');
   if(v.me.work.elapsed===shiftMs){
    await go(p,'pay');p.done=true;p.roles.add(p.role)
   }
  }
  await balance()
 }
 console.log(JSON.stringify({round:round+1,duration:Date.now()-since,totalSeconds:Math.round((Date.now()-start)/1000),jobs:squad.reduce((n,p)=>n+p.roles.size,0),money:await balance()}))
}
if(rounds>=10)for(const p of squad)assert.equal(p.roles.size,5);
db.close()

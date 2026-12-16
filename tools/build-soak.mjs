// Run with tools/with-society-preview.mjs. The parent owns a single ephemeral
// SQLite world. No test controls its time, and no session leaves the process.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const root=new URL(process.env.CITY_URL);
assert.equal(root.hostname,'127.0.0.1');
const rounds=Number(process.env.BUILD_ROUNDS||5),period=Number(process.env.BUILD_INTERVAL||1000);
assert(Number.isSafeInteger(rounds)&&rounds>0&&Number.isSafeInteger(period)&&period>=0);
const start=performance.now();
const timings={read:[],save:[],conflict:[],replay:[]};
async function client(){
 const r=await fetch(new URL('/city2d',root));
 const cookie=r.headers.get('set-cookie').split(';')[0];
 assert(cookie.startsWith('trial_id='));
 await r.arrayBuffer();
 return async function send(body,kind='read',unit=101){
  const t=performance.now();
  const response=await fetch(new URL('/api/world/build?unit=home:1:'+unit,root),{
   method:body?'POST':'GET',signal:AbortSignal.timeout(15000),
   headers:{cookie,origin:root.origin,'content-type':'application/json'},body:body?JSON.stringify(body):undefined
  });
  const data=await response.json();
  assert.equal(response.status,kind==='conflict'?409:200,data.error);
  timings[kind].push(performance.now()-t);
  return data
 }
}
const a=await client(),b=await client(),spare=await b(null,'read',102);
let current=await a();
const asset=crypto.randomUUID();
// Some kernels omit /proc/PID/task/PID/children. Resolve the launcher's
// preview sibling once, outside the timed requests. Never sample another run.
let preview,pageBytes;
try{
 pageBytes=Number(execFileSync('getconf',['PAGESIZE'],{encoding:'utf8'}));
 const ids=execFileSync('ps',['--ppid',String(process.ppid),'-o','pid='],{encoding:'utf8'}).trim().split(/\s+/);
 preview=ids.find(id=>id!==String(process.pid)&&readFileSync('/proc/'+id+'/cmdline','utf8').includes('society/preview.mjs'))
}catch{}
const sample=()=>{
 if(!preview)return null;
 const fields=readFileSync('/proc/'+preview+'/stat','utf8').split(' ');
 assert.equal(Number(fields[3]),process.ppid);
 return {pid:Number(preview),rssKiB:Number(fields[23])*pageBytes/1024,cpuTicks:Number(fields[13])+Number(fields[14])}
};
const begin=sample();
let peak=0;
for(let i=0;i<rounds;i++){
 const plan=structuredClone(current.plan);
 if(!i)plan.items.push({id:asset,kind:'chair',stored:false,x:490,y:350,r:0});
 plan.items.find(o=>o.id==='sofa').x=360+(i%10)*6;
 plan.floor=i%4;
 const body={eventId:crypto.randomUUID(),revision:current.revision,plan};
 current=await a(body,'save');
 assert.equal(current.revision,i+1);
 assert.equal(current.balance,1920);
 assert.deepEqual(current.owned,[asset]);
 assert.deepEqual(current.plan,plan);
 assert.deepEqual(await a(body,'replay'),current);
 await b({...body,eventId:crypto.randomUUID()},'conflict');
 const other=await b();
 assert.deepEqual(other.plan,current.plan);
 assert.equal(other.balance,2000);assert.deepEqual(other.owned,[]);
 assert.deepEqual(await b(null,'read',102),spare);
 const metrics=sample();if(metrics)peak=Math.max(peak,metrics.rssKiB);
 if(i%15===0)console.error('verified',i+1,'elapsed s',Math.round((performance.now()-start)/1000),metrics);
 if(i+1<rounds)await delay(Math.max(0,start+(i+1)*period-performance.now()))
}
const timingMs={};
for(const [name,samples] of Object.entries(timings)){
 samples.sort((a,b)=>a-b);
 timingMs[name]={n:samples.length,median:samples[Math.floor(samples.length*.5)],p95:samples[Math.floor(samples.length*.95)],max:samples.at(-1)}
}
console.log(JSON.stringify({rounds,periodMs:period,elapsedMs:performance.now()-start,node:process.version,begin,end:sample(),
 peakSampledRSSKiB:peak||null,timingMs,units:2,clients:2,furniture:current.plan.items.length,balance:current.balance},null,2))

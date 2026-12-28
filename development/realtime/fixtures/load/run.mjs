// Bind loopback only. No production account, remote WS, DNS or D1 binding.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {cpus,availableParallelism} from 'node:os';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {PATH} from '../../src/protocol.mjs';
import {host} from './host.mjs';
import {now,slots,mixes,metrics} from './scenarios.mjs';
import {checkout} from './checkout.mjs';

const {WebSocketServer}=createRequire(process.env.MINIFLARE_PACKAGE)('ws');
export async function run({scenario,n,duration,rtt=60,loss=0,storm=false,retain=true,revision=null}){
 const roster=slots(scenario,n),started=now();
 if(!Number.isInteger(duration)||duration<6000||!Number.isFinite(rtt)||!Number.isFinite(loss)||
   rtt<0||rtt>300||loss<0||loss>.03)throw Error('test settings');
 const network={rtt,loss,jitter:rtt?10:0},origin='https://fixture.invalid';
 const token=roster.map(()=>randomUUID()),auth=new Map(token.map((k,i)=>['fixture='+k,i]));
 const business=mixes[scenario]?await checkout({scenario,n,duration}):null;
 const lab=host({scenario,n,storm,retain,extend:business?.extend}),server=createServer((req,res)=>{
  const i=auth.get(req.headers.cookie);
  if(!business||i===undefined||req.headers.origin!==origin||req.method!=='POST'||
     req.socket.remoteAddress!=='127.0.0.1'||req.url!=='/test-checkout'){
   res.writeHead(404);res.end();return;
  }
  business.order(i,req.headers['x-fixture-order'],res);
 });
 const ws=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:1024});
 let reads=0,refused=0;
 const handshake=metrics(['upgrade','accept']);
 server.on('upgrade',(req,socket,head)=>{
  const i=auth.get(req.headers.cookie);reads++;
  if(i===undefined||req.headers.origin!==origin||req.url!==PATH||socket.remoteAddress!=='127.0.0.1'){
   refused++;socket.destroy();return;
  }
  const sent=Number(req.headers['x-fixture-opened']),at=now();
  if(Number.isFinite(sent)&&sent<=at)handshake.upgrade.add(at-sent);
  ws.handleUpgrade(req,socket,head,conn=>{lab.connect(i,conn);handshake.accept.add(now()-at)});
 });
 server.listen(0,'127.0.0.1',1024);await once(server,'listening');
 const cpu=process.cpuUsage(),thread=process.threadCpuUsage(),memory=[process.memoryUsage.rss()];
 let worker,closed=false;
 const memoryTimer=setInterval(()=>memory.push(process.memoryUsage.rss()),1000);
 let log;
 try{
  worker=new Worker(new URL('./clients.mjs',import.meta.url),{workerData:{
   port:server.address().port,scenario,n,network,token,origin,retain
  }});
  const error=new Promise((_,reject)=>{worker.once('error',reject);
   worker.once('exit',code=>{if(!closed)reject(Error('client exit '+code))})});
  async function event(name,timeout){
   const ctl=new AbortController();
   const timer=setTimeout(()=>ctl.abort(),timeout);
   try{
    const [m]=await Promise.race([error,once(worker,'message',{signal:ctl.signal})]);
    if(m.type!==name)throw Error('unexpected client reply');
    return m.report;
   }finally{clearTimeout(timer)}
  }
  await event('ready',45000);
  const start=now()+400;
  console.error('connected',n,'after',Math.round(start-started-400),'ms');
  lab.start(start,duration);worker.postMessage({type:'start',at:start,duration});
  log=setInterval(()=>{console.error(Math.round((now()-start)/1000),lab.stage,lab.online,'online',
    Math.round(process.memoryUsage.rss()/1048576),'MiB')},Math.min(30000,duration/4));
  // Drain the last packet, a possible transfer and final coalesced snapshot.
  await Promise.race([error,delay(Math.max(0,start+duration-now())+Math.max(1800,rtt*7))]);
  worker.postMessage({type:'summary'});
  const client=await event('summary',15000);
  const result=lab.close();closed=true;
  if(business)result.commerce=await business.summary();
  const wall=now()-started,processUs=process.cpuUsage(cpu);
  const data={revision,scenario,n,storm,retain,duration,network,local:true,clock:'shared-performance-origin-ms',
   scope:'loopback WebSocket, synthetic grips and sites, SQLite in memory, no renderer',started:new Date(started).toISOString(),
   wall:Math.ceil(wall),warmup:Math.ceil(start-started),hardware:{node:process.version,cpu:cpus()[0].model,
     available:availableParallelism(),quota:readFileSync('/sys/fs/cgroup/cpu.max','utf8').trim()},
   cpu:{serverUs:process.threadCpuUsage(thread),processUs,averageCores:+((processUs.user+processUs.system)/1000/wall).toFixed(3)},
   rss:{peak:Math.max(...memory),first:memory[0],last:memory.at(-1),samples:memory.filter((_,i)=>i%30===0)},
   auth:{reads,refused,handshake},server:result,client};
  worker.postMessage({type:'end'});
  return data;
 }finally{
  if(!closed)lab.close();
  clearInterval(log);clearInterval(memoryTimer);
  for(const c of ws.clients)c.terminate();
  ws.close();server.close();
  if(worker)await worker.terminate();
  if(business)await business.close();
 }
}
if(import.meta.main){
 const [scenario,count,seconds,out,rtt='60',loss='0']=process.argv.slice(2);
 const data=await run({scenario,n:Number(count),duration:Number(seconds)*1000,rtt:Number(rtt),loss:Number(loss),
  retain:process.env.XLRT_RETAIN!=='0',storm:process.env.XLRT_STORM==='1',revision:process.env.XLRT_REVISION??null});
 writeFileSync(out,JSON.stringify(data,null,2)+'\n');
 console.error(JSON.stringify({online:data.client.online,conflicts:data.server.ownershipConflicts,
  miscounts:data.server.mismatches,remaining:data.server.remaining,errors:data.client.errors,cores:data.cpu.averageCores}));
}

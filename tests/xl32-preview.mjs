// Local-only, disposable account. No connection to production or persistent stores.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {fixture,command} from './xl32-fixture.mjs';
const {req,db,place,clock}=await fixture();
let index=0;
const start=Date.now(),epoch=clock.motionMs,world=clock.worldMs;
const html=`<!doctype html><html lang="zh" data-nation="63"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>银杏路接驳试点</title>
<style>body{background:#f5f4ed;color:#153932;font:18px system-ui;margin:7vh auto;width:min(92%,720px)}main{background:white;padding:25px;border-radius:20px}canvas{margin-top:20px;border-radius:12px}button{font:inherit;color:white;background:#176458;border:none;padding:12px 18px;margin:4px;border-radius:9px;cursor:pointer}button:hover{background:#133f35}small{color:#53695d}[role=alert]{color:#ae3419}</style>
<small>交通运营 · 隔离测试 · 模拟银行</small><h1>银杏路 ⇄ 大学路</h1><main></main>
<script type="module">
import {mountCab} from '/city2d-cab-panel.js';
let stamp,phase;
async function sync(body){
 const res=await fetch('/ride',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
 const data=await res.json();phase=data.now;stamp=performance.now();return data;
}
mountCab(document.querySelector('main'),{load:()=>sync(),send:sync,origin:data=>data.index,now:()=>phase+performance.now()-stamp,land:()=>{}});
</script></html>`;
const server=createServer(async(r,res)=>{
 try{
  const url=new URL(r.url,'http://127.0.0.1:4817');
  if(r.headers.host!=='127.0.0.1:4817')return res.writeHead(403).end();
  if(url.pathname==='/')return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html);
  if(url.pathname==='/city-lab-engine.mjs'||/^\/city2d[-a-z0-9]*\.m?js$/.test(url.pathname))return res.writeHead(200,{'content-type':'text/javascript'}).end(readFileSync(new URL('../site'+url.pathname,import.meta.url)));
  if(url.pathname!=='/ride')return res.writeHead(404).end();
  let a;
  if(r.method==='POST'){
   if(r.headers.origin!==url.origin||r.headers['content-type']!=='application/json')return res.writeHead(403).end();
   let raw='';for await(const chunk of r)raw+=chunk;
   const body=JSON.parse(raw);if(body.type!=='xl32Cab')throw Error('type');
   a=command(body.op,body);
  }
  const delta=Date.now()-start;clock.motionMs=epoch+delta;clock.worldMs=world+Math.round(delta*1.5);
  place(0,index);
  const data=await req(a);
  if(a?.op==='arrive'&&data.arrival?.id===a.id)index=data.arrival.to==='大学路'?1:0;
  res.writeHead(data.status,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({...data,index}));
 }catch(e){console.error(e.message);res.writeHead(500).end()}
});
server.listen(4817,'127.0.0.1',()=>console.log('ready',process.pid));
process.once('SIGTERM',()=>server.close(()=>db.close()));

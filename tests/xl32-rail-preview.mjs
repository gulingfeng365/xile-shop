// Loopback-only harness for the actual station dialog, coach HUD and owner API.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {fixture,command} from './xl32-fixture.mjs';
import {expressStops} from '../site/city2d-rail-express.js';
const {req,clock,env,gate,db}=await fixture(30,{mature:true});
const scheduled=process.argv.includes('--timetable');
env.XL32_RAIL=scheduled?'timetable-v1':'isolated-v1';
const start=performance.now(),epoch=clock.motionMs,world=clock.worldMs;
let station=expressStops[0];
const html=`<!doctype html><html data-nation="63" lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>跨城高铁联调</title>
<style>body{font:17px system-ui;background:#eaf0ef;color:#123450;margin:5vh auto;width:min(92%,820px)}dialog,aside{color:inherit;border:0;border-radius:16px;padding:22px;background:white;width:min(80%,680px)}canvas,progress{width:100%;max-height:180px}button,select{font:inherit;padding:9px;margin:4px;border:1px solid #bad4d5;border-radius:7px;color:inherit;background:#f6fafa}button:hover,.primary{background:#145564;color:white}span{padding-right:15px}p,output{display:block;line-height:1.7}form{float:right}section{margin:14px auto}#game{display:none}</style>
<body data-world63-owner-play><main><small>交通运营 · 隔离车站 · 模拟站内定位</small><h1>贯通高铁</h1><canvas id="game"></canvas><div id="routeCard"></div><output id="status"></output><button id="enter">进站选车</button><dialog id="transport"><form method="dialog"><button>关闭</button></form><h2></h2><nav></nav><canvas width="900" height="256"></canvas><section></section></dialog></main>
<script>window.onerror=m=>document.getElementById('status').textContent=m;onunhandledrejection=e=>document.getElementById('status').textContent=e.reason</script>
<script type="module">
import {transport,stops} from './city2d-transit.js';
let data,stamp;
const status=document.getElementById('status'),enter=document.getElementById('enter');
const clock=()=>data.now+performance.now()-stamp;
async function sync(a){
 const reply=await fetch('/rail',a?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(a)}:{});
 const result=await reply.json();
 if(reply.ok){
  data=result;stamp=performance.now();
  enter.hidden=!!data.me.railJourney;
  status.textContent=data.me.railJourney?'运行区间 '+data.me.railJourney.from+' → '+data.me.railJourney.to:'当前车站 '+data.station;
 }
 return result;
}
await sync();
const open=transport({formalVehicles:true,enforcePlatforms:true,expressEnabled:()=>true,expressScheduled:()=>${scheduled},clock,railLife:sync,railRecord:()=>data.me,
 streetBus:{serves:()=>false,services:()=>[]},garage:()=>({}),atTransitStop:s=>s?.name===data.station,
 position:()=>[0,0],passenger:()=>Object.assign(()=>{},{view(){}}),track:()=>{},arrive:s=>status.textContent='已下车 · '+s.name});
enter.onclick=()=>open(stops.get(data.station),'高铁');
if(data.me.railJourney)open.resumeRail(data.me);else enter.click();
</script>`;
const server=createServer(async(r,res)=>{
 try{
  const u=new URL(r.url,'http://127.0.0.1:4818');
  if(r.headers.host!==u.host)return res.writeHead(403).end();
  if(u.pathname==='/')return res.writeHead(200,{'content-type':'text/html'}).end(html);
  if(/^\/(?:city-lab-engine|city2d[-a-z0-9]*)\.m?js$/.test(u.pathname))return res.writeHead(200,{'content-type':'text/javascript'}).end(readFileSync(new URL('../site'+u.pathname,import.meta.url)));
  if(u.pathname!=='/rail')return res.writeHead(404).end();
  let a;
  if(r.method==='POST'){
   if(r.headers.origin!==u.origin||r.headers['content-type']!=='application/json')return res.writeHead(403).end();
   let raw='';for await(const chunk of r)raw+=chunk;
   const body=JSON.parse(raw);a=command(body.op,{...body,type:'railLife'});
   if(a.op==='board')gate(station);
  }
  const ms=Math.floor(performance.now()-start);
  clock.motionMs=epoch+ms;clock.worldMs=world+Math.round(ms*clock.rate);
  const data=await req(a);
  if(a?.op==='arrive'&&data.status===200)station=data.me.railHistory[0].to;
  res.writeHead(data.status,{'content-type':'application/json','cache-control':'no-store'}).end(JSON.stringify({...data,station}));
 }catch(e){console.error(e.message);res.writeHead(500).end()}
});
server.listen(4818,'127.0.0.1',()=>console.log('ready',process.pid));
process.once('SIGTERM',()=>server.close(()=>db.close()));

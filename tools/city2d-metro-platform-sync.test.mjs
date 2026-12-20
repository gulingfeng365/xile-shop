import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const net=readFileSync(new URL('../site/city2d-online.js',import.meta.url),'utf8');
const submit=city.slice(city.indexOf(' metro2:async action=>{'),city.indexOf(' passenger:boardPassenger,'));
const neighborhood=net.slice(net.indexOf('export function neighborhood(')).split('\nexport ')[0].replace('export ','');
const ride={op:'board',from:'银杏路',to:'喜乐市政厅',service:'train-01'};
function setup(change=()=>{}){
 const calls=[];
 const unit={...ride,id:ride.service,docked:true,doors:1};
 const ctx={x:420,y:220,metro2Gate:{x:420,y:220,radius:29},autoTrip:{},scope:'owner',
  document:{hidden:false,addEventListener(){},getElementById:()=>null},performance:{now:()=>5},
  addEventListener(){},setInterval(){},AbortSignal:{timeout:()=>null},
  metro2SampleAtMotion:()=>unit,metro:{name:ride.from},near:()=> 'service',inMetro:()=>true,
  society:{visualReturnScope:()=>ctx.scope,live:()=>true,boardingIssue:()=>null,trafficTime:()=>10,
   compete:a=>{calls.push(a.op);return {ok:true}}},
  fetch:async(url,{body})=>{
   calls.push(JSON.parse(body).room);
   change(ctx,unit);
   return {ok:!ctx.offline,json:async()=>({nearby:[]})}
  }};
 ctx.online=runInNewContext(neighborhood+';neighborhood',ctx)(()=>({room:ctx.location||'metro-0:1',x:ctx.x,y:ctx.y}),()=>true,null,null,null,()=>ctx.scope);
 return {calls,ctx,send:runInNewContext('({'+submit+'}).metro2',ctx)};
}
test('publish the actual platform before requesting the seat once',async()=>{
 const {calls,send}=setup();
 assert.equal((await send(ride)).ok,true);
 assert.deepEqual(calls,['metro-0:1','board']);
});
test('a failed sample or changed trip, passenger, gate or train cannot submit boarding',async()=>{
 for(const change of [c=>c.offline=true,c=>c.autoTrip=null,c=>c.scope='other',c=>c.document.hidden=true,
  c=>c.metro.name='别站',c=>c.x=448.8,c=>c.near=()=>null,(_,u)=>u.id='other',(_,u)=>u.doors=.7,(_,u)=>u.docked=false]){
  const {calls,send}=setup(change);
  assert.ok((await send(ride)).error);
  assert.deepEqual(calls,['metro-0:1']);
 }
});
test('arrival on an existing train does not require platform presence',async()=>{
 const {calls,send}=setup();
 assert.equal((await send({...ride,op:'arrive'})).ok,true);
 assert.deepEqual(calls,['arrive']);
});

test('periodic presence cannot build a queue ahead of a platform confirmation',async()=>{
 const timers=[],calls=[],release=[];
 const ctx={document:{hidden:false,addEventListener(){},getElementById:()=>null},performance:{now:()=>5},
  addEventListener(){},setInterval:(fn,ms)=>{timers[ms]=fn},AbortSignal:{timeout:()=>null},
  fetch:async(url,{body})=>{calls.push(JSON.parse(body).room);await new Promise(r=>release.push(r));
   return {ok:true,json:async()=>({nearby:[]})}}};
 let room='street';
 const net=runInNewContext(neighborhood+';neighborhood',ctx)(()=>({room,x:420,y:220}),()=>true);
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 timers[1200]();await tick();
 for(let i=0;i<5;i++)timers[1200]();
 room='metro-0:1';
 const confirm=net.refresh();
 release.shift()();await tick();
 assert.deepEqual(calls,['street','metro-0:1']);
 release.shift()();await tick();
 assert.equal(calls.length,2);
 assert.equal(await confirm,true);
});

test('an unchanged recent acknowledged gate does not require another network round trip',async()=>{
 const {calls,send,ctx}=setup();
 await ctx.online.refresh();
 assert.equal((await send(ride)).ok,true);
 assert.deepEqual(calls,['metro-0:1','board']);
});
test('changed coordinates, expiry, loss of presence and a different room require fresh publication',async()=>{
 for(const change of [ctx=>ctx.x++,ctx=>ctx.scope="different",ctx=>ctx.performance.now=()=>6000,
  async ctx=>{ctx.offline=true;await ctx.online.refresh();ctx.offline=false},
  ctx=>ctx.location='metro-1:1']){
  const {calls,send,ctx}=setup();
  await ctx.online.refresh();
  await change(ctx);
  calls.length=0;
  await send(ride);
  assert.equal(calls[0],ctx.location||'metro-0:1');
 }
});

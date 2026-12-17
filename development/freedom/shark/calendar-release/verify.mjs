import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import patch from './patched.mjs';
import prior from './prior.mjs';
const config=JSON.parse(readFileSync('./calendar.json','utf8'));
const anchor=config.anchorWorldMs;
const real=1797289604017;
const mk=(raw=anchor,paused=1)=>({
 world_ms:raw,server_ms:real,rate:50,paused,revision:1,
 anchor_world_ms:raw,anchor_server_ms:real,day_index:20863,floor_day_index:20863
});
let row=mk(),writes=0,reads=0;
const env={WORLD:{prepare(sql){
 if(sql==='SELECT * FROM xile_world_now')return {first:()=>{reads++;return row}};
 return {bind:()=>({run:()=>{writes++;throw Error('unexpected write for unchanged sample')}})}
}},GAME_CALENDAR_ERA:JSON.stringify(config)};
const req=(path,method='GET')=>new Request('http://127.0.0.1'+path,{method});
const url='/api/world/clock';
let response=await patch.fetch(req(url),env);
assert.equal(response.status,200);
const {calendar,...raw}=await response.json();
assert.deepEqual(raw,await (await prior.fetch(req(url),env)).json());
assert.equal(calendar.localIso,'1995-01-01T00:00:00.000+08:00');
assert.equal(raw.paused,true);assert.equal(raw.rate,0);assert.equal(writes,0);
assert.equal((await patch.fetch(req(url,'POST'),env)).status,405);
row=mk(anchor+720000,0);
const after=await (await patch.fetch(req(url),env)).json();
assert.equal(after.calendar.localIso,'1995-01-01T00:12:00.000+08:00');
assert.equal(after.rate,50);assert.equal(after.worldMs-raw.worldMs,720000);assert.equal(writes,0);
assert.equal((await (await patch.fetch(req(url),{...env,GAME_CALENDAR_ERA:'invalid'})).json()).calendar,null);
let html=await (await patch.fetch(req('/transit'),env)).text();
assert.match(html,/游戏历/);assert.match(html,/departure<=worldMs&&worldMs<l.arrival/);
assert.match(html,/departure<=worldMs/);
row=mk();
const wire=createServer(async (req,res)=>{
 const p=new URL(req.url,'http://127.0.0.1').pathname;
 const r=p==='/api/world/transit'?Response.json({
  ok:true,signedIn:false,station:'bus', worldMs:anchor,rate:50,stops:{bus:'银杏路',dh:'东湖花市'},
  history:[],active:null,choices:{dh:[{from:'bus',to:'dh',line:'T1',departure:anchor+600000,arrival:anchor+1200000,left:19}]}
 }):p==='/transit'||p===url?await patch.fetch(new Request('http://127.0.0.1'+p,{method:req.method}),env):new Response('',{status:404});
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
});
if(process.env.BROWSER_PORT)wire.listen(+process.env.BROWSER_PORT,'127.0.0.1');
console.log('raw clock equivalence, old deadlines, pause/rates, invalid config and +12 min projection passed');

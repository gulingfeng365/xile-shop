import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../site/city2d-online.js',import.meta.url),'utf8');

const samplePeer={vehiclePaintAgeMs:0,alias:'peer',x:84020,y:72020,vehicle:1,angle:0,style:'sedan',paint:2,livery:0};
const good=(nearby=[samplePeer])=>({ok:true,json:async()=>({nearby:nearby.map(p=>({...p})),paused:false})});
const bad=status=>({ok:false,status});
function fixture(code){
 let time=0,scope='scope-a',pos={room:'street',x:84010,y:72010},enabled=true;
 const queue=[],requests=[],events={};
 const doc={hidden:false,getElementById:()=>null,addEventListener:(id,fn)=>events[id]=fn};
 const fakeFetch=async(url,{body})=>{requests.push(JSON.parse(body));const next=queue.shift();time+=next?.delay??0;return next??good([])};
 const load=new Function('fetch','document','performance','addEventListener','setInterval','AbortSignal',
  code.replace(/export /g,'')+'\nreturn neighborhood');
 const n=load(fakeFetch,doc,{now:()=>time},(id,fn)=>events[id]=fn,()=>{}, {timeout:()=>null})(
  ()=>pos,()=>enabled,null,null,null,p=>scope?{scope,area:Math.floor(p.x/840)+':'+Math.floor(p.y/720)}:null);
 return {n,paint:()=>n.heldVehiclePaint?.()??[],requests,send:async(t,response)=>{time=t;queue.push(response);await n.refresh()},
  clock:t=>time=t,setScope:s=>scope=s,move:q=>pos={...pos,...q},hide:()=>{doc.hidden=true;events.visibilitychange()},
  leave:()=>events.pagehide(),enabled:v=>enabled=v};
}

test('one 503 retains only the same road-car artwork until confirmation or expiry',async()=>{
 const f=fixture(code);
 await f.send(0,good([samplePeer,{...samplePeer,alias:'walking',vehicle:0},{...samplePeer,alias:'tram',style:'tram'}]));
 await f.send(1200,bad(503));
 assert.equal(f.n.nearby().length,0);
 const {vehicle,vehiclePaintAgeMs,...art}=samplePeer;
 assert.deepEqual(f.paint(),[art]);
 assert.ok(!('scope' in f.requests[1]));
 f.clock(2499);assert.equal(f.paint().length,1);
 f.clock(2500);assert.equal(f.paint().length,0);
 await f.send(2600,good());assert.equal(f.n.nearby()[0].alias,'peer');assert.equal(f.paint().length,0);
});
test('success without that car, another failure, and 4xx clear immediately',async()=>{
 for(const next of [good([]),bad(503),bad(401),bad(403),bad(404),bad(500)]){
  const f=fixture(code);
  await f.send(0,good());await f.send(1200,bad(503));await f.send(1400,next);
  assert.deepEqual(f.paint(),[]);
  assert.deepEqual(f.n.nearby(),[]);
 }
 for(const status of [401,403,404,500]){
  const f=fixture(code);await f.send(0,good());await f.send(1000,bad(status));
  assert.deepEqual(f.paint(),[]);
 }
});
test('scope, block, room and foreground changes do not leave vehicle artwork',async()=>{
 for(const change of [
  f=>f.setScope('other-character'),f=>f.setScope(null),f=>f.move({x:84850}),f=>f.move({room:'bank:1'}),
  f=>f.move({room:'other-street'}),f=>f.hide(),f=>f.leave(),f=>f.enabled(false)
 ]){
  const f=fixture(code);await f.send(0,good());await f.send(1200,bad(503));change(f);
  assert.deepEqual(f.paint(),[]);assert.deepEqual(f.n.nearby(),[]);
 }
 const f=fixture(code);await f.send(0,good());f.move({x:84850});await f.send(1200,bad(503));
 assert.equal(f.paint().length,0);
});

test('map draws the retained car as artwork only, outside the live-player path',()=>{
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const block=map.match(/if\(world63OwnerPlay&&!indoor\(\)\)for\(const p of online\.heldVehiclePaint\(\)\)\{([^]*?)\n  \}/)?.[1];
 assert.ok(block);
 assert.match(block,/actors\.push\(\{x:p\.x,y:p\.y,range:145,draw:\(\)=>motor\(/);
 assert.doesNotMatch(block,/roadBodies|addRoadBody|aimSubjects|roadWalkers|players|on(click|Pointer)|interaction/);
});

test('old server has no hold; server freshness boundary and entire RTT are observed',async()=>{
 const {vehiclePaintAgeMs,...legacyPeer}=samplePeer;
 for(const v of [legacyPeer,{...samplePeer,vehiclePaintAgeMs:7000},{...samplePeer,vehiclePaintAgeMs:-1},{...samplePeer,vehiclePaintAgeMs:'100'}]){
  const f=fixture(code);await f.send(0,good([v]));assert.equal(f.n.nearby().length,1);
  await f.send(50,bad(503));assert.equal(f.paint().length,0);
 }
 const f=fixture(code);
 await f.send(0,{...good([{...samplePeer,vehiclePaintAgeMs:6800}]),delay:150});
 await f.send(170,bad(503));assert.equal(f.paint().length,1);
 f.clock(199);assert.equal(f.paint().length,1);
 f.clock(200);assert.equal(f.paint().length,0);
});
test('server projects only relative age for existing fresh road vehicles',()=>{
 const server=readFileSync(new URL('../development/society/presence.mjs',import.meta.url),'utf8');
 const a=server.indexOf('const presenceMaxAgeMs='),b=server.indexOf('// Positions are ephemeral visual hints',a);
 assert.ok(a>=0&&b>a);
 const age=new Function(server.slice(a,b)+'return vehiclePaintAge;')();
 assert.equal(age(1,'sedan',999,1000),1);
 assert.equal(age(1,'v-patrol',1,7000),6999);
 for(const bad of [[1,'sedan',0,7000],[1,'sedan',1001,1000],[0,'sedan',1000,1000],[1,'tram',1000,1000]]){
  assert.equal(age(...bad),null);
 }
 assert.match(server,/p\.seen AS paintSeen/);
 assert.match(server,/nearby:results\.map\(\(\{[^\n]*,paintSeen,\.\.\.p\}\)/);
 assert.match(server,/if\(paintAge!==null\)item\.vehiclePaintAgeMs=paintAge/);
});

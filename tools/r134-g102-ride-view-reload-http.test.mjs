import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as rails from '../site/city2d-rail-resume.js';
import {nextG102CabinYaw} from '../site/city2d-g102-cabin.js';
import {g102RideViewReload} from '../development/rail/g102-ride-view-reload.mjs';

const source=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const city=source('city2d.js'),transit=source('city2d-transit.js');
const resume=cut(transit,' open.resumeRail=me=>',' open.legacyRailChoice=');
const turn=cut(city,'  leave.turnCabin=step=>{','\n }\n if(hasWindow){');
const view=cut(city,' leave.view=inside=>{',' leave.view(![');
function camera(leg){
 return new Function('leg','nextG102CabinYaw',
  'const line=leg.line,leave=()=>{},passage=leave,trainRide={},paused=()=>false;\n'+
  'const canvas={dataset:{passenger:"高铁"}},x=420,y=402,resize=()=>{},clearInput=()=>{};\n'+
  'const worldViewport={classList:{toggle(){}}}; let windowSide=0,cabinYaw=0,lastPaint="";\n'+turn+'\n'+view+
  'return {leave,canvas,camera:()=>({inside:!!canvas.dataset.cabin,yaw:cabinYaw,feet:[x,y]})};')(leg,nextG102CabinYaw);
}
function attachRide(p,leg,clock,render){
 return new Function('p','leg','clock','render','railwayPassage','railwayElapsed',
  'const open={},connections=[leg.line],enforcePlatforms=true,clockReady=()=>true,verifiedRail=new Map();\n'+
  'let ordinaryPending=false,pendingFlight=false,trip;\n'+
  'const ride=opts=>render(trip[0],opts,verifiedRail.get(trip[0]).me);\n'+resume+'\nreturn open.resumeRail(p.me);')(
  p,leg,clock,render,rails.railwayPassage,rails.railwayElapsed);
}

test('G102 reload from URL only repaints same-scope current ride, never from wrong or unbound CID',async t=>{
 const leg={line:{mode:'高铁',name:'G102',path:['喜乐西站','松泽湖站'],seconds:37},
  from:'喜乐西站',to:'松泽湖站'};
 const world='a'.repeat(64),scope='b'.repeat(64),elsewhere='c'.repeat(64);
 const room=rails.transitCabinLocation('高铁','G102',leg.from,leg.to)+':1';
 const journey={id:'g102-fixture-same-run',cid:'test-cid-A',worldScope:world,generation:3,
  motionProtocol:rails.railMotionProtocol,line:'G102',from:leg.from,to:leg.to,departMotion:100000,arriveMotion:137000};
 const record={readOnly:true,paused:false,worldScope:world,visualReturnScope:scope,
  trafficClock:{paused:false,protocol:rails.railMotionProtocol,motionMs:113000},
  me:{cid:journey.cid,generation:3,railJourney:journey,railHistory:[]}};
 let p=record,reads=0,locationReads=0;
 const server=createServer((req,res)=>{
  if(req.method!=='GET'){res.writeHead(405);res.end();return}
  if(req.url==='/open-world'){locationReads++;res.writeHead(200,{'Content-Type':'text/html'});res.end('<main aria-label="isolated reload">Rail reload fixture</main>');return}
  if(req.url!=='/api/world/society'){res.writeHead(404);res.end();return}
  reads++;res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'private, no-store'});res.end(JSON.stringify(p));
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port,memory=new Map();
 const storage=()=>({setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)});
 const path=new URL('/open-world',url);
 let last;
 async function load(type){
  const html=await fetch(path);assert.equal(html.status,200);await html.text();
  const current=await (await fetch(url+'/api/world/society')).json();
  const motion=current.trafficClock.motionMs;
  const lens=g102RideViewReload({storage,context:()=>({live:current,scope:current.visualReturnScope,world:current.worldScope,room,motion})});
  let frame,restored=false,paints=0;
  const attached=attachRide(current,leg,()=>motion,(existing,resume)=>{
   assert.equal(existing.from,leg.from);
   frame=camera(existing);frame.leave.view(false);
   restored=lens.restore({leg:existing,navigationType:type,pathname:path.pathname,resumed:resume.resumed,windowSide:0,
    paint:({inside,yaw})=>{
     paints++;frame.leave.view(true);
     for(let n=0;n<yaw/90;n++)assert.equal(frame.leave.turnCabin(1),true);
     frame.leave.view(inside);
    }});
  });
  last={current,frame,lens,attached,restored,paints};return last;
 }
 await load('navigate');
 assert.equal(last.restored,false);
 last.frame.leave.view(true);
 assert.equal(last.frame.leave.turnCabin(1),true);
 assert.equal(last.frame.leave.turnCabin(1),true);
 assert.deepEqual(last.frame.camera(),{inside:true,yaw:180,feet:[420,402]});
 assert.equal(last.lens.remember({leg,inside:true,yaw:180,windowSide:1}),false);
 assert.equal(last.lens.remember({leg,inside:true,yaw:180,windowSide:0}),true);
 assert.doesNotMatch([...memory.values()][0],/"(?:x|y|seat|windowSide|ticket|wallet)"/);
 await load('reload');
 assert.equal(last.attached,true);assert.equal(last.restored,true);assert.equal(last.paints,1);
 assert.deepEqual(last.frame.camera(),{inside:true,yaw:180,feet:[420,402]});
 // The existing ride UI accepts by generation; the new visual lens must independently reject CID mismatch.
 p={...record,me:{...record.me,cid:'test-cid-B'}};
 await load('reload');
 assert.equal(last.attached,true);assert.equal(last.restored,false);assert.equal(last.paints,0);
 assert.deepEqual(last.frame.camera(),{inside:false,yaw:0,feet:[420,402]});
 // Even internally consistent native data from another scope cannot consume this record.
 p={...record,visualReturnScope:elsewhere};await load('reload');assert.equal(last.paints,0);
 const {cid,worldScope,...legacy}=journey;
 p={...record,me:{...record.me,railJourney:legacy}};await load('reload');assert.equal(last.attached,true);assert.equal(last.paints,0);
 p={...record,me:{...record.me,railHistory:[{id:journey.id,generation:3,line:'G102',to:leg.to}]}};
 await load('reload');assert.equal(last.paints,0);
 p={...record,trafficClock:{...record.trafficClock,motionMs:journey.arriveMotion}};
 await load('reload');assert.equal(last.paints,0);
 assert.equal(reads,7);assert.equal(locationReads,7);
});

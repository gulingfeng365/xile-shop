import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cabMapFrame,cabExitPath} from '../site/city2d-cab-map-frame.js';
import {cabLegs} from '../site/city2d-cab-route.js';
import {cabDoorGeometry} from '../site/city2d-cab-physical.js';
import * as recovery from '../site/city2d-cab-pilot-exit.js';
// Physical frame logic uses the real surveyed route, projection and receipt;
// DOM, request transport, collision predicate and clock are deterministic fixtures.
const source=readFileSync(new URL('../site/city2d-cab-pilot-host.js',import.meta.url),'utf8')
 .replace(/^import .*;\s*$/gm,'').replace(/\bexport /g,'');
test('empty cab and riding occupancy hold; no catch-up jump or premature board; scope release',async()=>{
 let phase=9000,wall=0,scope='a'.repeat(64),panel,blocked=false,followed=0,release=0,commands=[],claim=0;
 let feet=[7843617,8346762];
 const id='j1',vehicleId='12345678-1234-4234-8234-123456789abc';
 let data={pilot:true,scope,generation:2,balance:30,journey:null};
 const clock=()=>({protocol:'world63-dual-phase-v1',rate:1.5,worldMs:100000+Math.round(phase*1.5),motionMs:phase,revision:1,paused:false});
 const element=()=>({isConnected:false,open:false,append(){},prepend(b){b.isConnected=true;this.button=b},remove(){this.isConnected=false},
  showModal(){this.open=true},close(){this.open=false;this.onclose?.()}});
 const travel=element();travel.open=true;
 const document={hidden:false,createElement:element,body:{append(){}}};let seq=0;
 const install=new Function('cabMapFrame','cabExitPath','mountCab','cabLegs','cabDoorGeometry',...Object.keys(recovery),'document','MutationObserver','setInterval','clearInterval','performance','crypto',
  source+';return installCabPilotMap')(cabMapFrame,cabExitPath,(_,opts)=>{panel=opts;return()=>{}},cabLegs,cabDoorGeometry,...Object.values(recovery),document,
  class{observe(){} disconnect(){}},()=>1,()=>{}, {now:()=>wall},{randomUUID:()=>`req-${++seq}`});
 const model=install({travel,scope:()=>scope,clock,feet:()=>feet,
  canFollow:()=>!blocked,canExit:()=>true,follow:()=>followed++,onClaim:()=>{claim++;return true},onRelease:()=>release++,onStatus:()=>{},
  fetcher:async(_,opts)=>{
   if(opts.method==='POST'){
    const c=JSON.parse(opts.body);commands.push(c.op);
    if(c.op==='call')data={...data,journey:{id,vehicleId,index:0,city:0,generation:2,state:'waiting',mode:'出租车',from:cabLegs[0].name,
     to:cabLegs[1].name,boardDoor:{x:7843617,y:8346762},exitDoor:{x:7844228,y:8347161},fare:6,quoteId:'q1',plan:{start:0,depart:phase,until:phase+cabLegs[1].duration,waits:[]},expires:phase+120000}};
    if(c.op==='board'){const q={...data.journey,state:'riding',plan:{start:0,depart:phase,until:phase+cabLegs[0].duration,waits:[]}};
     data={...data,journey:q,balance:24,receipt:{...q,receiptId:'b1',status:'settled'}}}
   }
   return {ok:true,json:async()=>JSON.parse(JSON.stringify(data))}
  }});
 model.tick();for(let i=0;i<20;i++)await Promise.resolve();assert.ok(travel.button);await travel.button.onclick();assert.ok(panel);
 await panel.send({op:'call',mode:'出租车',from:cabLegs[0].name,to:cabLegs[1].name});model.tick();
 assert.equal(model.frame().motionMs,phase);
 blocked=true;const original=model.frame().motionMs;phase+=20000;wall+=20000;model.tick();assert.equal(model.frame().motionMs,original);
 await assert.rejects(panel.send({op:'board',id}),/尚未安全/);assert.ok(!commands.includes('board'));
 blocked=false;phase+=250;wall+=250;model.tick();assert.equal(model.frame().motionMs,original+250);
 let ticks=0;while(!model.frame().ready&&ticks++<100){phase+=250;wall+=250;model.tick()}assert.ok(model.frame().ready);
 feet=[cabLegs[0].point.x,cabLegs[0].point.y];await assert.rejects(panel.send({op:'board',id}),/实际侧门/);assert.ok(!commands.includes('board'));feet=[7843617,8346762];
 await panel.send({op:'board',id});model.tick();assert.equal(model.frame().state,'riding');assert.equal(claim,1);assert.equal(followed,1);
 const start=model.frame().motionMs;blocked=true;phase+=1000;wall+=1000;model.tick();assert.equal(model.frame().motionMs,start);
 blocked=false;phase+=250;wall+=250;model.tick();assert.equal(model.frame().motionMs,start+250);
 scope='b'.repeat(64);model.tick();assert.equal(release,1);assert.ok(!model.riding());model.dispose();
});

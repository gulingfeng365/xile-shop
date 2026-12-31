import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState,readState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {cabLegs} from '../site/city2d-cab-route.js';
import {cabMapFrame,cabExitPath} from '../site/city2d-cab-map-frame.js';
import {cabDoorGeometry,cabStopPose} from '../site/city2d-cab-physical.js';
import {rememberCabExit,pendingCabExit} from '../site/city2d-cab-resume.js';
import * as recovery from '../site/city2d-cab-pilot-exit.js';
const instance='12345678-1234-4234-8234-123456789abc';
const digest=db=>createHash('sha256').update(JSON.stringify(['society_world','society_entities','bank_accounts','society_receipts'].map(t=>db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()))).digest('hex');
function localStorage(){
 const map=new Map();return ()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)})
}
async function until(f){for(let i=0;i<1000&&!f();i++)await new Promise(r=>setTimeout(r,5));assert.ok(f(),'actual asynchronous host did not reach expected state')}
const source=readFileSync(new URL('../site/city2d-cab-pilot-host.js',import.meta.url),'utf8')
 .replace(/^import .*;\s*$/gm,'').replace(/\bexport /g,'');
function browser({scope,clock,initial,storage,fetcher,opened=false,blocked=false}){
 let routeActive=false,checks=0,refresh,panel,coords=initial.slice(),visible=opened,obstructed=blocked,land=[],follow=[],claimed=0,released=0,currentScope=scope;
 const element=()=>({isConnected:false,open:false,append(){},prepend(b){b.isConnected=true;this.button=b},remove(){this.isConnected=false},
  showModal(){this.open=true},close(){this.open=false;this.onclose?.()}});
 const travel=element();travel.open=visible;
 const document={hidden:false,createElement:element,body:{append(){}}};
 const install=new Function('cabMapFrame','cabExitPath','mountCab','cabLegs','cabDoorGeometry',...Object.keys(recovery),'document','MutationObserver','setInterval','clearInterval','performance','crypto',
  source+';return installCabPilotMap')(cabMapFrame,cabExitPath,(_,o)=>{panel=o;return()=>{}},cabLegs,cabDoorGeometry,...Object.values(recovery),document,
  class{observe(){}disconnect(){}},fn=>{refresh=fn;return 1},()=>{},{now:()=>0},crypto);
 const model=install({travel,scope:()=>currentScope,clock:()=>clock,feet:()=>model.riding()?null:coords,recoveryFeet:()=>{checks++;return coords},storage,fetcher,
  canFollow:()=>!obstructed,canExit:()=>!obstructed,
  follow:p=>{follow.push([p.x,p.y]);coords=[p.x,p.y]},
  onClaim:()=>{claimed++;return true},onRelease:()=>released++,onStatus:()=>{},onExit:path=>{land.push(path);routeActive=true;return ()=>routeActive}});
 return {model,travel,document,checks:()=>checks,refresh:()=>refresh(),interrupt:()=>{routeActive=false},panel:()=>panel,land,follow,feet:()=>coords,setFeet:p=>{coords=p},block:b=>{obstructed=b},setScope:v=>{currentScope=v},claimed:()=>claimed,released:()=>released}
}
test('actual original scoped gateway: precommit loss and postcommit lost response, cold GET restores one exact side door with original paid receipt',async t=>{
 const formal=sandbox(),pilot=sandbox();t.after(()=>{formal.db.close();pilot.db.close()});
 const u=await guest(formal.db,100),other=await guest(formal.db,100),actor=await guest(pilot.db,30);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:33000000000,worldMs:1700000000000,paused:false,rate:1.5};
 const f=create(clock.worldMs),s=create(clock.worldMs);const cid='formal-cab-exit-role';
 f.people[u.id]={...newBlankPlayer(),cid,generation:2};f.people[other.id]={...newBlankPlayer(),cid:'other',generation:2};
 s.people[actor.id]={...newBlankPlayer(),cid:'isolated-cab-exit-role',generation:2};
 s.cabFleetPilot={scope:'isolated-cab-pilot-v1',vehicles:[{id:instance,mode:'出租车',city:0,ownerKind:'enterprise',operatorId:'fixture-company',licensed:true,serviceStatus:'active',stopIndex:1,seats:4}]};
 formal.XILE_DB.batch([formal.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(clock.worldMs),...writeState(formal.XILE_DB,f,7)]);
 pilot.XILE_DB.batch(writeState(pilot.XILE_DB,s,7));
 pilot.db.exec('CREATE TABLE xl32_cab_pilot_identity(singleton INTEGER PRIMARY KEY,marker TEXT,uid TEXT,cid TEXT,generation INTEGER,pilot_uid TEXT)');
 pilot.db.prepare('INSERT INTO xl32_cab_pilot_identity VALUES(1,?,?,?,?,?)').run('isolated-cab-pilot-v1',u.id,cid,2,actor.id);
 const env={...formal,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)},XL32_CAB_PILOT_DB:pilot.XILE_DB,
  XL32_CAB_PILOT:'isolated-v1',XL32_CAB_PILOT_SCOPE:JSON.stringify({uid:u.id,cid,generation:2,pilotUid:actor.id})};
 const app=world63OwnerEntry({}),origin='https://cab-interrupted-exit.invalid';
 let officialFeet=cabLegs[0].point;
 async function req(who,command){
  const {x,y}=who.id===u.id?officialFeet:cabLegs[0].point;
  formal.db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)').run(who.id,'street',x,y,0,Date.now(),'fixture');
  const res=await app.fetch(new Request(origin+'/api/world/world63/cab-pilot',{headers:{origin,'Content-Type':'application/json',cookie:'__Host-xile_session='+who.token},
   ...(command?{method:'POST',body:JSON.stringify(command)}:{})}),env);
  return {status:res.status,data:await res.json()};
 }
 const advance=at=>{clock.worldMs+=Math.ceil((at-clock.motionMs)*clock.rate);clock.motionMs=at};
 const before=digest(formal.db);
 const cmd=(op,o)=>({op,request:crypto.randomUUID(),...o});
 const call=await req(u,cmd('call',{from:cabLegs[0].name,to:cabLegs[1].name,mode:'出租车'}));assert.equal(call.status,200,call.data.error);
 assert.equal(call.data.journey.actor,undefined);assert.equal(call.data.journey.cid,undefined);
 const q=call.data.journey;advance(q.plan.until);officialFeet=q.boardDoor;
 const paid=await req(u,cmd('board',{id:q.id,quoteId:q.quoteId,fare:q.fare}));assert.equal(paid.status,200,paid.data.error);
 assert.equal(paid.data.balance,24);const ride=paid.data.journey;
 advance(ride.plan.until);
 const scope=paid.data.scope,storage=localStorage();let attempts=[],getCount=0,stage='drop-before',readsDone=0;
 const fetcher=async(_,opts)=>{
  const command=opts.method==='POST'?JSON.parse(opts.body):null;
  if(command?.op==='arrive'){
   attempts.push(command);
   if(stage==='drop-before'){stage='drop-after';throw Error('network before owner')}
  }else if(!command)getCount++;
  const r=await req(u,command);
  if(command?.op==='arrive'&&stage==='drop-after'){stage='read-only';assert.equal(r.status,200,r.data.error);throw Error('network after owner committed')}
  if(!command)readsDone++;
  return {ok:r.status===200,status:r.status,json:async()=>r.data};
 };
 const initial=[q.boardDoor.x,q.boardDoor.y];
 const live=browser({scope,clock,initial,storage,fetcher,opened:true});
 live.model.tick();await until(()=>!!live.travel.button);await live.travel.button.onclick();await until(()=>!!live.panel());
 live.model.tick();assert.equal(live.model.frame().ready,true);
 const beforeLoss=readsDone;
 await assert.rejects(live.panel().send({op:'arrive',id:q.id}),/network before owner/);
 await until(()=>readsDone>beforeLoss);await new Promise(r=>setTimeout(r,0));
 assert.equal((await req(u)).data.journey.id,q.id);assert.equal((await req(u)).data.balance,24);
 assert.equal(recovery.hasPilotCabExit(storage,scope),true);
 await assert.rejects(live.panel().send({op:'arrive',id:q.id}),/network after owner committed/);
 assert.equal(attempts.length,2);assert.equal(attempts[0].request,attempts[1].request);
 const settled=await req(u);assert.equal(settled.data.journey,undefined);assert.equal(settled.data.balance,24);
 assert.equal(settled.data.arrival.arrivalRequest,attempts[0].request);assert.equal(settled.data.arrival.receiptId,paid.data.receipt.receiptId);
 assert.deepEqual(settled.data.arrival.point,ride.exitDoor);
 assert.notDeepEqual(settled.data.arrival.point,cabLegs[1].point);
 await until(()=>readsDone>=getCount);live.model.dispose();
 // Real cold GET with the original saved source point, not a synthetic
 // position or a second arrival/payment. The geometry gate can delay recovery.
 const cold=browser({scope,clock,initial,storage,fetcher,blocked:true});
 const reads=getCount;cold.model.tick();await until(()=>getCount>reads);await until(()=>{cold.model.tick();return cold.checks()>0});
 cold.model.tick();assert.equal(cold.follow.length,0);assert.equal(cold.land.length,0);
 // A transient auth bootstrap with no scope cannot move anything; the
 // same verified life may recover after the actual read returns again.
 cold.setScope(null);cold.model.tick();assert.equal(cold.model.riding(),false);
 assert.equal(recovery.hasPilotCabExit(storage,scope),true);
 cold.setScope(scope);const reread=getCount,prior=cold.checks();cold.model.tick();await until(()=>getCount>reread);await until(()=>{cold.model.tick();return cold.checks()>prior});
 cold.block(false);cold.setFeet([0,0]);cold.model.tick();assert.equal(cold.follow.length,0);assert.equal(cold.model.riding(),false);
 cold.setFeet(initial);cold.model.tick();assert.equal(cold.follow.length,1);
 assert.deepEqual(cold.follow[0],[cabStopPose(1).x,cabStopPose(1).y]);
 assert.deepEqual(cold.land,[[[ride.exitDoor.x,ride.exitDoor.y]]]);
 cold.model.tick();assert.equal(cold.land.length,1);assert.equal(cold.model.riding(),false);
 cold.setFeet([ride.exitDoor.x,ride.exitDoor.y]);cold.model.tick();
 assert.equal(recovery.hasPilotCabExit(storage,scope),false);
 cold.model.tick();assert.equal(cold.land.length,1);assert.equal(attempts.length,2);
 assert.equal((await req(other)).status,403);
 const replay=await req(u,attempts[0]);assert.equal(replay.status,200,replay.data.error);assert.equal(replay.data.balance,24);
 const tx=pilot.db.prepare('SELECT delta FROM society_receipts WHERE actor=? AND request_id=?').get(actor.id,attempts[0].request);
 assert.equal(tx.delta,0);assert.equal(pilot.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(actor.id,attempts[0].request).n,1);
 assert.equal((await readState(pilot.XILE_DB)).state.cabFleetPilot.vehicles[0].stopIndex,1);
 assert.equal(digest(formal.db),before);
 cold.model.dispose();
});
test('same exact owner scope, request and side door required; station marker, altered receipt/role, future and stale proof all fail closed',()=>{
 const a=cabLegs[0],b=cabLegs[1],scope='a'.repeat(64),g=2,door={x:7844228,y:8347161};
 const journey={id:'trip',vehicleId:instance,index:0,city:0,generation:g,state:'riding',mode:'出租车',from:a.name,to:b.name,
  boardDoor:{x:7843617,y:8346762},exitDoor:door,fare:6,quoteId:'quote',plan:{start:0,depart:100,until:100+a.duration,waits:[]}};
 const receipt={...journey,receiptId:'paid',status:'settled'};
 const time={protocol:'world63-dual-phase-v1',revision:1,motionMs:journey.plan.until,worldMs:100000,paused:false,rate:1.5};
 const data={pilot:true,scope,generation:g,journey,receipt,clock:time};
 const frame=cabMapFrame({journey,receipt,generation:g,scope,currentScope:scope,clock:time});
 assert.ok(frame);
 const arrival={id:journey.id,generation:g,to:b.name,point:door,stationPoint:b.point,motionMs:time.motionMs,
  vehicleId:instance,receiptId:'paid',arrivalRequest:'arrive-once'};
 const done={...data,journey:undefined,arrival};
 function prepare(){const s=localStorage();assert.equal(recovery.rememberPilotCabExit(s,scope,data,frame,'arrive-once'),'arrive-once');return s}
 const s=prepare();
 assert.equal(recovery.pendingPilotCabExit(s,scope,data,time.motionMs),null);assert.equal(recovery.hasPilotCabExit(s,scope),true);
 assert.equal(recovery.pendingPilotCabExit(s,scope,done,time.motionMs-1),null);assert.equal(recovery.hasPilotCabExit(s,scope),true);
 assert.deepEqual(recovery.pendingPilotCabExit(s,scope,done,time.motionMs).door,door);
 const cases=[
  ['wrong scope',{...done,scope:'b'.repeat(64)},'b'.repeat(64)],
  ['wrong generation',{...done,generation:3},scope],
  ['wrong request',{...done,arrival:{...arrival,arrivalRequest:'other'}},scope],
  ['wrong side door',{...done,arrival:{...arrival,point:b.point}},scope],
  ['wrong receipt',{...done,receipt:{...receipt,receiptId:'other'}},scope],
  ['wrong vehicle',{...done,arrival:{...arrival,vehicleId:'other'}},scope],
  ['wrong active journey',{...done,journey:{...journey,id:'other'}},scope],
 ];
 for(const [label,packet,life] of cases){const t=prepare();assert.equal(recovery.pendingPilotCabExit(t,life,packet,time.motionMs),null,label);assert.equal(recovery.hasPilotCabExit(t,scope),false,label)}
 const expired=prepare();assert.equal(recovery.pendingPilotCabExit(expired,scope,done,time.motionMs+120001),null);assert.equal(recovery.hasPilotCabExit(expired,scope),false);
 const denied=()=>{throw Error('storage unavailable')};assert.equal(recovery.rememberPilotCabExit(denied,scope,data,frame,'arrive-once'),null);
 const legacy=localStorage();const me={cid:'same-life',generation:g,cabJourney:journey,cabReceipt:receipt};
 assert.equal(rememberCabExit(legacy,scope,me,journey.id),true);
 assert.deepEqual(pendingCabExit(legacy,scope,{...me,cabJourney:undefined,cabArrival:arrival},0,time.motionMs),door);
});

test('a completed door handoff wins over a late riding poll and a cancelled connector never pulls the actor back',async()=>{
 const a=cabLegs[0],b=cabLegs[1],scope='a'.repeat(64),generation=2,storage=localStorage();
 const journey={id:'trip',vehicleId:instance,index:0,city:0,generation,state:'riding',mode:'出租车',from:a.name,to:b.name,
  boardDoor:{x:7843617,y:8346762},exitDoor:{x:7844228,y:8347161},fare:6,quoteId:'quote',plan:{start:0,depart:100,until:100+a.duration,waits:[]}};
 const receipt={...journey,receiptId:'paid',status:'settled'};
 const clock={protocol:'world63-dual-phase-v1',revision:1,motionMs:journey.plan.until,worldMs:100000,paused:false,rate:1.5};
 const riding={pilot:true,scope,generation,journey,receipt,clock};
 let delayed=false,release,writes=0;
 const fetcher=async(_,opts)=>{
  if(!opts.body)return {ok:true,json:()=>delayed?new Promise(r=>{release=()=>r(riding)}):riding};
  const command=JSON.parse(opts.body);assert.equal(command.op,'arrive');writes++;
  return {ok:true,json:()=>({...riding,journey:undefined,arrival:{id:journey.id,generation,to:b.name,point:journey.exitDoor,
   stationPoint:b.point,motionMs:clock.motionMs,vehicleId:instance,receiptId:receipt.receiptId,arrivalRequest:command.request}})};
 };
 const live=browser({scope,clock,initial:[journey.boardDoor.x,journey.boardDoor.y],storage,fetcher,opened:true});
 try{
  live.model.tick();await until(()=>!!live.travel.button);await live.travel.button.onclick();
  live.model.tick();assert.ok(live.model.riding());
  delayed=true;live.refresh();await until(()=>!!release);
  const result=await live.panel().send({op:'arrive',id:journey.id});
  live.panel().land(result.arrival);
  assert.equal(live.land.length,1);assert.equal(live.model.riding(),false);
  const count=live.follow.length;
  release();await new Promise(r=>setTimeout(r,0));live.model.tick();
  assert.equal(live.model.riding(),false);assert.equal(live.follow.length,count);
  assert.equal(live.model.leaving(),true);live.interrupt();assert.equal(live.model.leaving(),false);live.setFeet([journey.exitDoor.x+4,journey.exitDoor.y]);
  live.model.tick();live.model.tick();
  assert.equal(live.follow.length,count);assert.equal(live.land.length,1);
  assert.equal(recovery.hasPilotCabExit(storage,scope),false);assert.equal(writes,1);
 }finally{release?.();live.model.dispose()}
});

test('hidden or busy first frame preserves the next passenger read, including direct scope switches',async()=>{
 const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
 let release,calls=0;
 const fetcher=async(_,opts)=>{
  assert.ok(!opts.body);
  const index=calls++;
  const payload={pilot:true,generation:1,scope:[a,b,c][index]};
  if(index===0)return {ok:true,json:()=>new Promise(r=>{release=()=>r(payload)})};
  return {ok:true,json:async()=>payload};
 };
 const live=browser({scope:a,clock:{},initial:[0,0],storage:localStorage(),fetcher});
 try{
  live.document.hidden=true;live.model.tick();assert.equal(calls,0);
  live.document.hidden=false;live.model.tick();await until(()=>!!release);
  live.setScope(b);live.model.tick();assert.equal(calls,1);
  release();await new Promise(r=>setTimeout(r,0));live.model.tick();assert.equal(calls,2);
  await new Promise(r=>setTimeout(r,0));live.model.tick();assert.equal(calls,2);
  live.setScope(c);live.travel.open=true;live.model.tick();await until(()=>!!live.travel.button);
  assert.equal(calls,3);assert.equal(live.model.riding(),false);
 }finally{release?.();live.model.dispose()}
});

test('the city adapter checks pedestrians at the door and throughout the physical exit',()=>{
 const city=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=city.indexOf('cabPilotMap=installCabPilotMap'),end=city.indexOf('onStatus:tell',start);
 assert.ok(start>=0&&end>start);
 const adapter=city.slice(start,end);
 assert.ok(adapter.includes('recoveryFeet:()=>streetFootScene()&&!streetTramRide'));
 assert.ok(adapter.includes('!pedestrianVehicleBlocked(roadWalkers,a,b,u,v)'));
 assert.ok(adapter.includes('curbEgressPath=path=points'));
 assert.ok(city.includes('if(motionModalActive()||cabPilotMap?.riding()||cabPilotMap?.leaving())return;'));
 assert.ok(city.includes('path!==curbEgressPath||!pedestrianVehicleBlocked(roadWalkers,x,y,u,v)'));
});

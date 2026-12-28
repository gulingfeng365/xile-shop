import test from 'node:test';
import assert from 'node:assert/strict';
import {metro2Cycle,metro2Gate,metro2Sample,metro2Name,metro2LegacyRun} from '../../../site/city2d-corridors.js';
import {ownerFixture} from '../fixtures/owner.mjs';
import {member} from '../fixtures/connection.mjs';
import {metroPose,sameCabin,busPose,PassengerView} from '../src/transit.mjs';

const stamp={permitted:true,world:'world63',epoch:'trial',life:1,version:1,motionMs:0,worldMs:0};
const presence='/api/world/world63/society/presence';
test('50 passengers at the same R849 metro gate, resuming in motion and confirming one arrival per account',
 {timeout:150000},async t=>{
 const n=50,base=Math.floor(1802480000000/metro2Cycle)*metro2Cycle,at=base+25000;
 const w=await ownerFixture(n,{at,init:(s,id,i)=>Object.assign(s.people[id],{cid:'fixture-commuter-'+i,generation:1})});
 t.after(()=>w.close());
 const train=metro2Sample(at);
 const ticket=(i,op='board')=>({type:'metro2',op,request:'commute-'+i+'-'+op,service:train.id,
  ...(op==='board'?{from:train.from,to:train.to}:{})});
 const gate={room:'metro-0:1',x:metro2Gate.x,y:metro2Gate.y,vehicle:false};
 async function post(i,q,path){
  const result=await w.send(i,q,path);
  if(!result.ok)throw Error('request '+i+' '+q.op+' '+result.status+' '+(await result.json()).error);
  return result.json();
 }
 assert.equal((await w.send(0,ticket(0))).status,409,'missing foot');
 // Same timetable sample. Exercise the existing single-world CAS without
 // replacing the transaction model. Not a 50-writer throughput claim.
 for(let i=0;i<n;i++){
  await post(i,gate,presence);
  const v=await post(i,ticket(i));
  assert.equal(v.me.metro2Journey.id,train.id);
 }
 const snapshot=await w.read();
 const read=(state,i)=>state.people[w.users[i].id];
 const departure=stamp=>Array.from({length:n},(_,i)=>metroPose(read(snapshot.state,i),stamp));
 const grant={...stamp,worldMs:at,motionMs:at/50,version:snapshot.version};
 const boarded=departure(grant);
 assert.ok(boarded.every(p=>p?.phase==='boarding'&&p.service===train.id&&p.cabin===null));
 assert.equal(sameCabin(boarded[0],boarded[1]),false);
 const replay=await post(4,ticket(4));assert.equal(replay.replay,true);
 Object.assign(w.env,{WORLD63_DUAL_PHASE:'cutover-v1'});
 Object.assign(w.clock,{protocol:'world63-dual-phase-v1',rate:1.5,motionMs:(train.depart+train.until)/100,
  worldMs:at+120000,revision:2});
 const moving=departure({...grant,worldMs:w.clock.worldMs,motionMs:w.clock.motionMs});
 assert.ok(moving.every(p=>p?.phase==='riding'&&p.fraction===.5));
 const v=await (await w.send(0)).json();
 assert.equal(v.me.metro2Journey.id,train.id);
 w.clock.motionMs=train.until/50-1;w.clock.worldMs+=120000;
 assert.equal((await w.send(0,ticket(0,'arrive'))).status,409);
 w.clock.motionMs++;w.clock.worldMs+=2;
 const waiting=departure({...grant,worldMs:w.clock.worldMs,motionMs:w.clock.motionMs});
 assert.ok(waiting.every(p=>p?.phase==='awaiting-exit'));
 for(let i=0;i<n;i++){
  const out=await post(i,ticket(i,'arrive'));
  assert.equal(out.me.metro2History.id,train.id);assert.equal(out.me.metro2History.to,train.to);
  assert.equal(out.me.metro2Journey,undefined);
 }
 assert.equal((await post(1,ticket(1,'arrive'))).replay,true);
 const after=await w.read();
 for(let i=0;i<n;i++){
  assert.equal(metroPose(read(after.state,i),grant),null);
  assert.equal(read(after.state,i).metro2History.id,train.id);
 }
 const receipts=w.db.prepare("SELECT count(*) n,sum(abs(delta)) total FROM society_receipts WHERE request_id LIKE 'commute-%'").get();
 assert.equal(receipts.n,100);assert.equal(receipts.total,0);
 assert.equal(w.db.prepare('SELECT count(*) n FROM bank_accounts WHERE deposit=2000').get().n,n);
 t.diagnostic(JSON.stringify({n,stops:[train.from,train.to],replays:2,receipts,carriages:'not supplied'}));
});

test('legacy journey retains five-second motion anchors and old cabins cannot cross into new scopes',async()=>{
 const ride={generation:1,id:metro2Name+':0',from:'银杏路',to:'喜乐市政厅',depart:200000,until:200000+metro2LegacyRun};
 const entry={mode:'metro2',view:{generation:1,metro2Journey:ride},grant:{...stamp,cabin:3,motionMs:6500}};
 let row=entry;
 const actor=member('test');
 const display=new PassengerView(actor,async()=>row);
 assert.equal(await display.refresh(),true);
 assert.equal(display.current.fraction,.5);
 const q=display.current;
 assert.ok(sameCabin(q,{...q,life:4}));
 for(const patch of [{cabin:null},{cabin:1},{service:'next'},{epoch:'old'},{world:'other'}]){
  assert.equal(sameCabin(q,{...q,...patch}),false);
 }
 row={...entry,grant:{...entry.grant,motionMs:9000,version:3}};
 assert.ok(await display.refresh());assert.equal(display.current.phase,'awaiting-exit');
 row={...entry,grant:{...entry.grant,motionMs:9200,version:4},view:{}};
 assert.equal(await display.refresh(),false);assert.equal(display.current,null);
 row=entry;
 assert.equal(await display.refresh(),false);assert.equal(display.current,null);
 row={...entry,grant:{...entry.grant,motionMs:9300,version:5}};
 actor.owner++;assert.equal(await display.refresh(),false);
});

test('bus possession and exit need a current verified lease; stale reads cannot replace travel',async()=>{
 const synced={mode:'bus',view:{ok:true,state:'riding',route:'q',from:'A',to:'B',cycle:0,vehicleId:'6',
  leaseId:'private-lease',x:15,y:2},grant:{...stamp,cabin:1}};
 assert.equal(busPose({...synced.view,leaseId:null},synced.grant),null);
 let finish;
 const view=new PassengerView(member('a'),async()=>new Promise(resolve=>{finish=resolve}));
 const first=view.refresh(),late=finish,second=view.refresh();
 finish(synced);assert.ok(await second);
 late(null);assert.equal(await first,false);
 assert.equal(view.current.service,'6');
 assert.equal(view.current.leaseId,undefined);
 const offline=view.refresh();view.clear();finish(synced);
 assert.equal(await offline,false);assert.equal(view.current,null);
});

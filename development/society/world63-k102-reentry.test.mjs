import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {blockKey} from '../../site/city2d-grid.js';
import {ordinaryRail,ordinaryRailGate,terminals,railAxes} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {consist} from '../../site/city2d-terminal.js';
import {trainPosition} from '../../site/city2d-alignment.js';
import {railwayPassage,railwayElapsed,railMotionProtocol} from '../../site/city2d-rail-resume.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const client=readFileSync(new URL('../../site/city2d-transit.js',import.meta.url),'utf8');
const start=client.indexOf(' open.resumeRail=me=>{'),end=client.indexOf(' open.legacyRailChoice=',start);
assert.ok(start>=0&&end>start);
function resumed(me,motion){
 const make=new Function('clock','connections','railwayPassage','railwayElapsed',`
 const open={},pendingFlight=false,ordinaryPending=false,enforcePlatforms=true,verifiedRail=new WeakMap(),clockReady=()=>true;
 let trip=null,last=null;
 const ride=opts=>{last={opts,leg:trip[0],record:verifiedRail.get(trip[0])}};
 ${client.slice(start,end)}
 return {open,get:()=>last};
 `);
 const m=make(()=>motion,[ordinaryRail],railwayPassage,railwayElapsed);
 return m.open.resumeRail(me)?m.get():null;
}

test('official K102 surviving reload is same owner and original physical trip; one zero-cost arrival at Songze Lake',async()=>{
 const {db,XILE_DB}=sandbox();
 const a=await guest(db,123),b=await guest(db,91),reconnected=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reconnected),a.id);
 const worldMs=1700000000000,motionMs=33000000000,state=create(worldMs);
 try{
  for(const actor of [a,b]){
   act(state,actor.id,{type:'shop',firm:6,price:18});
   Object.assign(state.people[actor.id],{cid:'fixture-'+actor.id,generation:2});
  }
  db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
  const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const app=world63OwnerEntry({}),origin='https://ordinary-fixture.invalid',path='/api/world/world63/society';
  const req=(token,body,at='')=>app.fetch(new Request(origin+path+at,{method:body?'POST':'GET',
   headers:{origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  const get=async token=>{const r=await req(token);assert.equal(r.status,200);return r.json()};
  const [from,to]=ordinaryRail.path;assert.deepEqual([from,to],['喜乐西站','松泽湖站']);
  const t=terminals.find(v=>v.name===from),room='metro-'+blockKey(t.i,t.j)+':1';
  const present=gate=>req(a.token,{room,x:gate.x,y:gate.y,vehicle:false},'/presence');
  const board={type:'railLife',op:'board',line:ordinaryRail.name,from,to,request:'k102-board-original'};
  assert.equal((await present(metro2Gate)).status,200);
  assert.equal((await req(a.token,board)).status,409,'not the high-speed gate');
  assert.equal((await present(ordinaryRailGate)).status,200);
  const boarded=await req(a.token,{...board,request:'k102-board-confirmed'});
  assert.equal(boarded.status,200);
  const original=(await boarded.json()).me.railJourney;
  assert.equal(original.line,'K102');
  assert.equal(original.id,'k102-board-confirmed');
  assert.equal(original.departMotion,motionMs);
  clock.motionMs+=32500;clock.worldMs+=48750;
  const rebound=await get(reconnected);
  assert.equal(rebound.me.cid,'fixture-'+a.id);
  assert.deepEqual(rebound.me.railJourney,original);
  const r=resumed(rebound.me,clock.motionMs);
  assert.equal(r.opts.resumed,true);assert.equal(r.leg.line.name,'K102');assert.equal(r.leg.to,to);
  assert.equal(r.record.me.railJourney.id,original.id);
  const elapsed=railwayElapsed(original,clock.motionMs);assert.equal(elapsed,32500);
  const track=railAxes.find(v=>v.name===r.leg.line.alignment);
  const initial=trainPosition(track,from,0,0,consist.pitch),inMotion=trainPosition(track,from,elapsed/(ordinaryRail.seconds*1000),0,consist.pitch);
  assert.ok(inMotion.at>initial.at&&Number.isFinite(inMotion.at));
  assert.equal(resumed((await get(b.token)).me,clock.motionMs),null,'other login cannot open old train');
  assert.equal(resumed({...rebound.me,generation:3},clock.motionMs),null,'generation is not transferable');
  assert.equal(resumed({...rebound.me,railJourney:{...original,motionProtocol:undefined}},clock.motionMs),null,'no invented chainage for old legacy tickets');
  assert.equal((await req(reconnected,{...board,request:'k102-board-another'})).status,409,'no new boarding');
  const command={type:'railLife',op:'arrive',line:'K102',journey:original.id,request:'k102-arrive-confirmed'};
  clock.motionMs=original.arriveMotion-1;clock.worldMs=worldMs+Math.floor((clock.motionMs-motionMs)*1.5);
  assert.equal((await req(reconnected,command)).status,409);
  clock.motionMs++;clock.worldMs=worldMs+Math.floor((clock.motionMs-motionMs)*1.5);
  assert.equal((await req(b.token,command)).status,409);
  const arrived=await req(reconnected,command);assert.equal(arrived.status,200);
  const view=(await arrived.json()).me;
  assert.equal(view.railJourney,undefined);assert.equal(resumed(view,clock.motionMs),null);
  assert.equal(view.railHistory.filter(q=>q.id===original.id).length,1);
  assert.equal(view.railHistory[0].to,to);
  assert.equal((await(await req(a.token,command)).json()).replay,true);
  assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(a.id).map(r=>r.delta),[0,0]);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,123);
 }finally{db.close()}
});

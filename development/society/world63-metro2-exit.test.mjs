import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {metro2Action} from './rail-life.mjs';
import {guest,sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {metro2Gate,metro2SampleAtMotion} from '../../site/city2d-corridors.js';
import {blockKey,placeBlock} from '../../site/city2d-grid.js';

test('formal metro arrival creates one private pending A exit, fresh authenticated reads retain it until valid consumption',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const {db,XILE_DB}=sandbox(),app=world63OwnerEntry({}),base=1700000000000;
 const actor=await guest(db,123),other=await guest(db,87),state=create(base);
 for(const u of [actor,other])state.people[u.id]={...newBlankPlayer(),cid:'metro-exit-'+u.id,generation:2};
 state.people[other.id].metro2History={id:'older-history',to:'喜乐市政厅',at:base};
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 let clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:500,worldMs:base,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const send=async(u,body,path='')=>{
  const origin='https://metro-exit-fixture.invalid';
  const response=await app.fetch(new Request(origin+'/api/world/world63/society'+path,{method:body?'POST':'GET',
   headers:{Cookie:'__Host-xile_session='+u.token,Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  return {status:response.status,body:await response.json()};
 };
 const pos=(u,room,x,y)=>send(u,{room,x,y,vehicle:false},'/presence');
 const command=(u,op,request,extra)=>send(u,{type:'metro2',op,request,...extra});
 const [i,j]=placeBlock(0,60,4),arrivalRoom='metro-'+blockKey(i,j)+':1';
 try{
  const service=metro2SampleAtMotion(clock.motionMs);
  assert.equal((await pos(actor,'metro-0:1',metro2Gate.x,metro2Gate.y)).status,200);
  const board=await command(actor,'board','metro-board',{from:service.from,to:service.to,service:service.id});
  assert.equal(board.status,200,JSON.stringify(board.body));
  const dest=service.to;clock={...clock,revision:4,motionMs:service.until/50,worldMs:base+10000};
  const arrive=await command(actor,'arrive','metro-arrive',{service:service.id});
  assert.equal(arrive.status,200,JSON.stringify(arrive.body));
  const r=arrive.body.me.metro2PendingExit;
  assert.equal(r.to,dest);assert.equal(r.id,service.id);assert.equal(r.generation,2);assert.equal(r.uid,actor.id);
  assert.equal(arrive.body.me.metro2Journey,undefined);
  const refresh=(await send(actor)).body.me;assert.deepEqual(refresh.metro2PendingExit,r);
  assert.equal((await send(other)).body.me.metro2PendingExit,undefined);
  assert.equal((await pos(other,arrivalRoom,420,499)).status,200);
  const exit={station:dest,service:service.id};
  assert.equal((await command(other,'exitA','other-exit',exit)).status,409);
  assert.equal((await command(actor,'exitA','wrong-room',exit)).status,409);
  assert.equal((await pos(actor,arrivalRoom,420,499)).status,200);
  assert.equal((await command(actor,'exitA','wrong-station',{...exit,station:'银杏路'})).status,409);
  const done=await command(actor,'exitA','right-exit',exit);
  assert.equal(done.status,200,JSON.stringify(done.body));
  assert.equal(done.body.me.metro2PendingExit,undefined);
  assert.deepEqual(done.body.me.metro2LastExit,{id:service.id,to:dest,generation:2});
  assert.equal((await command(actor,'exitA','right-exit',exit)).body.replay,true);
  assert.equal((await command(actor,'exitA','second-exit',exit)).status,409);
  assert.equal((await send(actor)).body.me.metro2PendingExit,undefined);
  assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(actor.id).map(q=>q.delta),[0,0,0]);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor.id).deposit,123);
 }finally{db.close()}
});

test('a re-used account with a new character generation cannot consume a previous-generation pending record',()=>{
 const clock={protocol:'world63-dual-phase-v1',motionMs:9000,rate:1.5,paused:false};
 const record={uid:'same-account',cid:'same-character',generation:1,id:'previous',to:'银杏路'};
 const p={cid:'same-character',generation:2,metro2PendingExit:record};
 const check=(ok,why)=>{if(!ok)throw Error(why)};
 assert.throws(()=>metro2Action({now:1},p,{op:'exitA',station:'银杏路',service:'previous'},
  {room:'metro-0:1',x:420,y:499},check,clock,record.uid),/没有该站的待出站行程/);
 assert.deepEqual(p.metro2PendingExit,record);
});

test('mobile map resumes only current held station, then a successful A exit returns to that station gate',async()=>{
 const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const active=source.slice(source.indexOf('let metro2Busy=false,legacyRailBusy=false,metroExitBusy=false'),
  source.indexOf('function openTransportDesk',source.indexOf('let metro2Busy=false,legacyRailBusy=false,metroExitBusy=false')));
 assert.match(active,/exitPendingMetroA/);assert.match(active,/updateMetro2/);
 const verify=new Function('assert',`
  const doc={hidden:false},world63OwnerPlay=true,document=doc,mapEntryPainted=true;
  const metro2Stops=['银杏路','喜乐市政厅'],metro2Board={};
  const button=()=>({}),$=()=>({}),dockLegacyRailConfirmation=()=>{};
  let passage,cab,car,cycleRide,silverRide,coastRide,roadTrip,bridgeRide;
  const inDetention=()=>false,openTransit={legacyRailChoice(){return null}},metro2SampleAtMotion=()=>null;
  const uid='same-account',cid='same-role',id='same-run',to='喜乐市政厅',generation=2;
  const held={uid,cid,id,to,generation},gate={x:7894120,y:8350068,tile:{id:'real-civic-tile'}};
  let mode='street',locationId='street',metro,x=0,y=0,roomArt,opened=0,checkpoint=0,sent;
  const inMetro=()=>mode==='metro'&&locationId!=='street',indoor=inMetro,near=()=>inMetro()?'exit':null;
  const metroStreetGate=name=>name===to?gate:null;
  const subway=tile=>{assert.equal(tile,gate.tile);mode='metro';locationId='metro-civic';metro={name:to};opened++};
  const online={refresh:async()=>{}},canvas={dataset:{floor:1}},destinations=()=>{},refresh=()=>{},tell=()=>{};
  const rememberStreetView=()=>checkpoint++,autoTrip=null;
  let me={cid,generation,metro2History:{id,to}};
  const society={trafficTime:()=>10000,live:()=>true,visualReturnScope:()=>'a'.repeat(64),tradeSnapshot:()=>({me}),
   compete:async a=>{sent=a;me={cid,generation,metro2LastExit:{id,to,generation}};return {me}}};
  ${active}
  return async ()=>{
   updateMetro2();assert.equal(opened,0);
   me.metro2PendingExit={...held,generation:1};updateMetro2();assert.equal(opened,0);
   me.metro2PendingExit=held;updateMetro2();assert.equal(opened,1);
   assert.equal(exitPendingMetroA(),true);
   await new Promise(resolve=>setTimeout(resolve,0));
   assert.deepEqual(sent,{type:'metro2',op:'exitA',station:to,service:id});
   assert.deepEqual([x,y],[gate.x,gate.y]);assert.equal(checkpoint,1);
   updateMetro2();assert.equal(opened,1);
  };
 `);
 await verify(assert)();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {hash} from './worker.mjs';
import {authoredPublicLobby,isolatedPublicLobbyEntry,publicLobbyFixtureSchema,publicLobbyTTL} from './world63-public-lobby-isolated.mjs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {terminals} from '../../site/city2d-hubs.js';
import {blocker,streetStops,westRailTicketCounter} from '../../site/city2d-geometry.js';
import {isolatedWestRailTicketCounter} from './world63-west-rail-ticket-counter.mjs';
import {isolatedNationalRailOrders,nationalRailTariffBytes,nationalRailTicketFixtureSchema} from './world63-national-rail-orders-isolated.mjs';

const starting=1810000000000,firstEpoch='national-initial-world.formal.v1';
const players={a:{cid:'cid-a',generation:2},b:{cid:'cid-b',generation:1}};
async function setup(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const dir=mkdtempSync(join(tmpdir(),'world63-public-lobby-')),path=join(dir,'scene.sqlite');
 const db=new DatabaseSync(path),db2=new DatabaseSync(path);
 t.after(()=>{db2.close();db.close();rmSync(dir,{recursive:true,force:true})});
 for(const q of ['database/schema.sql','database/migrations/youdan-bank.sql','database/migrations/city2d-society.sql'])
  db.exec(readFileSync(new URL('../../'+q,import.meta.url),'utf8'));
 db.exec(publicLobbyFixtureSchema);
 const receipt=(epoch,num)=>db.prepare("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,'initial-national-world',0,?,?)")
  .run(epoch,num,starting-500);
 receipt(firstEpoch,1);
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now:starting-500}));
 const now={protocol:'world63-dual-phase-v1',worldMs:starting,real:starting,motion:7200,paused:false,rate:1.5,revision:3};
 const tick=n=>{now.motion+=n;now.real+=n};
 const token={};
 const save=(uid,p)=>db.prepare("INSERT INTO society_entities VALUES('people',?,1,?) ON CONFLICT(kind,entity_id) DO UPDATE SET body=excluded.body").run(uid,JSON.stringify(p));
 for(const uid of Object.keys(players)){
  db.prepare("INSERT INTO users VALUES(?,?,'','',1000,'')").run(uid,uid);save(uid,players[uid]);
 }
 for(const [name,uid] of [['first','a'],['reopen','a'],['other','b']]){
  token[name]=crypto.randomUUID();
  db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(token[name]),uid);
 }
 function terminal(name){
  const {i,j}=terminals.find(x=>x.name===name),tile=world.at(i*width,originY(j));
  const terminal='metro-'+tile.key,[x,y]=tile.stops[terminal];return authoredPublicLobby(world,terminal,x,y);
 }
 const west=terminal('喜乐西站'),other=terminal('云埠东站'),air=terminal('喜乐银杏机场');
 let crossing=null,presence=null;
 const make=d=>isolatedPublicLobbyEntry({db:d,world,clock:()=>({...now,motionMs:now.motion}),wallNow:()=>now.real,
  readTrustedPresence:w=>presence?.(w),readTrustedCrossing:w=>crossing?.(w)});
 const svc=make(db),svc2=make(db2);
 const fetch=(name,method='GET',service=svc)=>{
  const req=new Request('https://example.invalid/api/world/world63/society?feed=public-lobby&uid=a&floor=1&terminal='+west.terminal,
   {method,...(token[name]?{headers:{cookie:'__Host-xile_session='+token[name]}}:{}),
    ...(method==='POST'?{body:JSON.stringify({room:west.room,...west.door,floor:1,cid:'cid-a',enter:true})}:{})});
  return service.fetch(req);
 };
 const project=async(...args)=>(await fetch(...args)).json();
 function observe(op,lobby,sequence,change=(x=>x)){
  crossing=w=>{
   const street={...lobby.door,room:'street',floor:0,scene:'yard-walk-7',onFoot:true};
   const inner={...(op==='enter'?lobby.entry:lobby.innerExit),room:lobby.room,floor:1,scene:street.scene,onFoot:true};
   return change({...w,op,complete:true,scene:street.scene,sequence,terminal:lobby.terminal,door:lobby.door,
    atReal:now.real,from:{...(op==='enter'?street:inner),motion:now.motion-40},
    to:{...(op==='enter'?inner:street),motion:now.motion}});
  };
 }
 function present(lobby,sequence,change=(x=>x)){
  presence=w=>change({...w,...lobby.entry,door:lobby.door,terminal:lobby.terminal,
   room:lobby.room,floor:1,sequence,onFoot:true,atReal:now.real});
 }
 return {db,world,west,other,air,now,tick,receipt,save,svc,svc2,fetch,project,observe,present};
}
test('real Xile West first-floor anchor requires a private entry and recent continuing same-scene presence',async t=>{
 const f=await setup(t);
 assert.deepEqual(await f.project('first'),{publicLobby:null});
 assert.equal((await f.fetch('unknown')).status,401);
 assert.equal((await f.fetch('first','POST')).status,405);
 assert.equal(f.svc.record('a','without-frame').code,'missing-trusted-door-crossing');
 f.observe('enter',f.west,1);
 assert.equal(f.svc.record('a','actual-entry').ok,true);
 assert.equal(f.svc2.record('a','replayed-entry').code,'replayed-crossing');
 assert.deepEqual(await f.project('first'),{publicLobby:null},'entry alone is not continued admission');
 f.present(f.west,1,q=>({...q,x:610,y:480})); // Actual indoor foot point is NOT the restore target.
 const original=await f.project('first'),second=await f.project('reopen','GET',f.svc2);
 assert.deepEqual(original,second);
 assert.deepEqual(original.publicLobby,{mode:'world63-public-lobby-v1',scope:original.publicLobby.scope,
  terminal:f.west.terminal,floor:1,anchor:'public-hall-entry',x:420,y:470});
 assert.match(original.publicLobby.scope,/^[a-f0-9]{64}$/);
 assert.deepEqual(await f.project('other'),{publicLobby:null});
 f.save('a',{...players.a,railJourney:{line:'G102'}});
 assert.deepEqual(await f.project('first'),{publicLobby:null},'before rail seat resume, never project a lobby');
 f.save('a',{...players.a,cid:'replacement'});
 assert.deepEqual(await f.project('first'),{publicLobby:null});
 f.save('a',players.a);f.tick(100);
 f.observe('leave',f.other,2);
 assert.equal(f.svc.record('a','wrong-door').code,'wrong-lobby-visit');
 f.observe('leave',f.west,2);
 assert.equal(f.svc2.record('a','actual-exit').ok,true);
 assert.equal(f.svc.record('a','same-exit-again').code,'replayed-crossing');
 assert.deepEqual(await f.project('reopen','GET',f.svc2),{publicLobby:null});
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
 assert.equal(f.db.prepare('SELECT SUM(balance) AS sum FROM users').get().sum,2000);
});
test('expired, wrong-world, unsupported and impossible doorway frames do not grant same-room resume',async t=>{
 const f=await setup(t);
 assert.equal(authoredPublicLobby(f.world,'G102-cabin',420,470),null);
 f.observe('enter',f.west,1,q=>({...q,door:{...q.door,x:q.door.x+1}}));
 assert.equal(f.svc.record('a','altered-door').code,'no-authored-public-door');
 f.observe('enter',f.west,1,q=>({...q,from:{...q.from,x:q.from.x+45}}));
 assert.equal(f.svc.record('a','from-a-distance').code,'nonphysical-door-transition');
 f.observe('enter',f.west,1,q=>({...q,to:{...q.to,x:420,y:250}}));
 assert.equal(f.svc.record('a','teleport-to-ticket-gate').code,'nonphysical-door-transition');
 f.observe('enter',f.west,1,q=>({...q,to:{...q.to,floor:2}}));
 assert.equal(f.svc.record('a','edited-floor').code,'nonphysical-door-transition');
 f.observe('enter',f.air,1);
 assert.equal(f.svc.record('a','public-airport').state,'public-lobby');
 f.present(f.air,1,q=>({...q,atReal:q.atReal-1001}));
 assert.deepEqual(await f.project('first'),{publicLobby:null});
 f.present(f.air,1,q=>({...q,room:'G102-cabin:1'}));
 assert.deepEqual(await f.project('first'),{publicLobby:null});
 f.present(f.air,1);assert.equal((await f.project('first')).publicLobby.terminal,f.air.terminal);
 f.receipt('national-initial-world.formal.v2',2);
 f.db.prepare('UPDATE society_world SET version=2').run();
 assert.deepEqual(await f.project('first'),{publicLobby:null});
 f.tick(100);f.observe('enter',f.air,2);
 assert.equal(f.svc.record('a','new-world-entry').ok,true);
 f.present(f.air,2);f.tick(publicLobbyTTL+1);
 assert.deepEqual(await f.project('first'),{publicLobby:null},'a fresh provider frame cannot extend the original short entry lease');
});

test('West station G101/G102 ticket consultation requires the active walk, actual counter event and two signed valid fare approvals',async t=>{
 const f=await setup(t),op='station-owner';
 f.db.exec(nationalRailTicketFixtureSchema);
 const [finance,station]=await Promise.all([0,1].map(()=>crypto.subtle.generateKey('Ed25519',true,['sign','verify'])));
 const hex=x=>Buffer.from(x).toString('hex');
 const publicKey=async p=>hex(await crypto.subtle.exportKey('raw',p.publicKey));
 const c=()=>({...f.now,motionMs:f.now.motion});
 const orders=isolatedNationalRailOrders({db:f.db,clock:c,wallNow:()=>f.now.real,financeKey:await publicKey(finance)});
 let action=null;
 const service=isolatedWestRailTicketCounter({lobby:f.svc,orders,world:f.world,worldClock:c,readTrustedCounterAction:v=>action?.(v)});
 assert.deepEqual(service.services().map(it=>it.line).sort(),['G101','G102']);
 assert.equal((await service.prepare('a','trusted-desk')).code,'missing-trusted-lobby-entry');
 f.observe('enter',f.west,1);
 assert.equal(f.svc.record('a','entrance-frame').ok,true);
 f.present(f.west,1);
 assert.equal((await service.prepare('a','trusted-desk')).code,'not-at-west-ticket-counter');
 assert.equal((await service.prepare('b','trusted-desk')).code,'missing-trusted-lobby-entry');
 let seq=1;
 // Match the real north aisle and east approach, not the route through the
 // kiosk's box or a teleport from lobby spawn. Each test scene tick is 50ms.
 const points=[];
 for(let y=465;y>=275;y-=5)points.push([420,y]);
 for(let x=425;x<603;x+=5)points.push([x,275]);
 points.push(westRailTicketCounter.point);
 for(const [x,y] of points){
  f.tick(50);seq++;
  assert.equal(blocker(f.west.room,x,y,f.world,true),undefined);
  f.present(f.west,seq,p=>({...p,x,y}));
 }
 assert.equal((await service.prepare('a','trusted-desk')).code,'missing-trusted-counter-action');
 const g=service.services().find(x=>x.line==='G102');
 const act=patch=>v=>({...v,...g,type:'rail-single-ticket-inquiry',onFoot:true,vehicle:false,
  actionReal:v.frameReal,actionMotion:v.frameMotion,...patch});
 action=act({counter:'other-desk'});
 assert.equal((await service.prepare('a','trusted-desk')).code,'missing-trusted-counter-action');
 action=act({line:'K102'});
 assert.equal((await service.prepare('a','trusted-desk')).code,'wrong-counter-service');
 action=act({floor:2});
 assert.equal((await service.prepare('a','trusted-desk')).code,'missing-trusted-counter-action');
 action=act({});
 const missing=await service.prepare('a','trusted-desk');
 assert.equal(missing.code,'no-approved-station-account-or-fare');assert.equal(missing.order,null);
 f.db.prepare("INSERT INTO users VALUES(?,?,'','',1000,'')").run(op,op);
 f.db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'test')").run(op,100,'station-bank-test');
 f.db.prepare('INSERT INTO r91_rail_station_operator VALUES(?,?,?,?,?,?,NULL)')
  .run(f.west.terminal,op,1,await publicKey(station),starting-10000,starting+60000);
 const approved={...g,station:f.west.terminal,operator_uid:op,operator_revision:1,tariff_id:'isolated-test-tariff',tariff_revision:1,
  bank_units:43,starts_ms:starting-2000,ends_ms:starting+40000,approved_ms:starting-3000};
 const encoded=nationalRailTariffBytes(approved);
 const [ss,fs]=await Promise.all([station,finance].map(k=>crypto.subtle.sign('Ed25519',k.privateKey,encoded).then(hex)));
 const approval=await hash(JSON.stringify([Array.from(encoded),ss,fs]));
 f.db.prepare('INSERT INTO r91_rail_approved_tariff VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  approved.tariff_id,1,g.line,g.from,g.to,approved.station,op,1,43,
  approved.starts_ms,approved.ends_ms,approved.approved_ms,approval,ss,fs);
 const positive=await service.prepare('a','trusted-desk');
 assert.equal(positive.ready,true);
 assert.equal(positive.quote.amount,43);
 assert.equal(positive.code,'quote-only-no-settlement');
 assert.equal(positive.quote.purchaseAvailable,false);
 assert.equal(positive.order,null);
 assert.equal(positive.futureBookingFence.count,1);
 assert.equal(positive.futureBookingFence.approval,approval);
 assert.equal(positive.futureBookingFence.terminal,f.west.terminal);
 assert.ok(positive.futureBookingFence.expiresReal<=f.now.real+1000);
 const late=isolatedWestRailTicketCounter({world:f.world,worldClock:c,lobby:f.svc,
  readTrustedCounterAction:v=>action(v),orders:{inspectFare:async(...args)=>{
   const q=await orders.inspectFare(...args);
   f.present(f.west,seq);
   return q
  }}});
 assert.equal((await late.prepare('a','trusted-desk')).code,'counter-work-item-no-longer-current');
 f.present(f.west,seq,p=>({...p,x:603,y:275}));f.save('a',{...players.a,generation:3,cid:'other-cid'});
 assert.equal((await service.prepare('a','trusted-desk')).code,'missing-trusted-lobby-entry');
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM r91_rail_single_order').get().n,0);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM wallet_ledger').get().n,0);
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(op).deposit,100);
});

test('the existing West terminal action is consultation only, physically in the public hall',()=>{
 const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const component=main.split('function showWestRailTicketCounter(){')[1].split('function nearbyAssembly(){')[0];
 assert.match(component,/near\(\)!==westRailTicketCounter.id/);
 assert.match(component,/room\?\.\[westRailTicketCounter.id\]/);
 assert.match(component,/正式售票尚未开通/);
 assert.doesNotMatch(component,/fetch\(|railLife|\.compete\(|\.visit\(|openTransit\(/);
 assert.match(main,/k===westRailTicketCounter.id&&inMetro\(\)\)\{showWestRailTicketCounter\(\);return\}/);
});

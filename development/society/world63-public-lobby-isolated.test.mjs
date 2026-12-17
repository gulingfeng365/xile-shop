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
import {streetStops} from '../../site/city2d-geometry.js';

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

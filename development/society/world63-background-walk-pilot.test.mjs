import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createBackgroundWalkPilot} from './world63-background-walk-pilot.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {flows,pedestrianVehicleBlocked,roadVehicleFootprint} from '../../site/city2d-traffic.js';

const world=expand(region(simulate(0)),0,()=>{});
const shoulder=[8095130,8401320],end=[8095140,8401320];
let uidCount=0;
function fixture({from=shoulder,to=end}={}){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE journey (uid TEXT PRIMARY KEY, data TEXT NOT NULL)');
 const uid='account-'+ ++uidCount,journey='accepted-walk-a';
 let scope={uid,cid:'bound-character',generation:2,epoch:'formal-v2',map:'known-national-map',eligible:true};
 let motionMs=11800,worldMs=2000000,revision=2,paused=false,traffic=[],occupancyMode='ready';
 const row=db.prepare('SELECT data FROM journey WHERE uid=?');
 const store={
  read:key=>JSON.parse(row.get(key)?.data??'null'),
  cas(key,prior,next,want){
   if(!scope.eligible||['uid','cid','generation','epoch','map'].some(k=>scope[k]!==want[k]))return false;
   return (prior===null?db.prepare('INSERT OR IGNORE INTO journey VALUES(?,?)').run(key,JSON.stringify(next)):
    db.prepare('UPDATE journey SET data=? WHERE uid=? AND data=?').run(JSON.stringify(next),key,JSON.stringify(prior))).changes===1;
  }
 };
 const intents=new Map([[journey,{id:journey,from,to,scope:{...scope},confirmed:true,order:1}]]);
 const sessions=new Set(['tab-a','tab-b']);
 const make=()=>createBackgroundWalkPilot({world,store,
  sessionScope:session=>sessions.has(session)?scope:null,actorScope:key=>key===uid?scope:null,
  clock:()=>({worldMs,motionMs,revision,paused,rate:paused?0:1.5,protocol:dualPhaseV1}),
  resolveIntent:(_scope,key)=>intents.get(key),
  occupancy:({from,to,revision})=>occupancyMode==='absent'?null:{
   from:occupancyMode==='stale'?from-50:from,to,revision,epoch:scope.epoch,map:scope.map,
   bodies:traffic,complete:occupancyMode!=='partial'}
 });
 return {uid,journey,db,make,intents,store,sessions,update:v=>{scope={...scope,...v}},
  ticks:(elapsed,calendarElapsed=Math.round(elapsed*1.5))=>{motionMs+=elapsed;worldMs+=calendarElapsed},
  getScope:()=>scope,setFrame:(bodies,mode='ready')=>{traffic=bodies;occupancyMode=mode},
  pause:()=>{paused=true},resume:()=>{paused=false;revision++}};
}

test('real rural map, durable SQLite position: ticks walk an accepted segment with no open page; reading a fresh session never advances',async()=>{
 assert.equal(world.at(...shoulder).key,243052409);
 const f=fixture(),s=f.make();
 assert.equal(await s.start('tab-a','unconfirmed'),null);
 assert.deepEqual(await s.start('tab-a',f.journey),{journey:f.journey,status:'walking',position:shoulder});
 f.sessions.delete('tab-a');
 f.ticks(50);
 assert.deepEqual((await s.advance(f.uid)).position,[8095131.8,8401320]);
 assert.deepEqual((await f.make().read('tab-b')).position,[8095131.8,8401320]);
 assert.deepEqual((await s.advance(f.uid)).position,[8095131.8,8401320]);
 for(let n=0;n<5;n++){f.ticks(50);await s.advance(f.uid)}
 assert.deepEqual(await f.make().read('tab-b'),{journey:f.journey,status:'arrived',position:end});
 assert.equal(await f.make().read('tab-a'),null);
 f.db.close();
});

test('calendar alone, stalled scheduler, missing, partial or stale frames do not grant distance, and a valid frame resumes from the same point',async()=>{
 const f=fixture(),s=f.make();
 await s.start('tab-a',f.journey);
 f.ticks(0,300);
 assert.deepEqual((await s.advance(f.uid)).position,shoulder);
 f.ticks(3000);
 assert.deepEqual(await s.advance(f.uid),{journey:f.journey,status:'waiting',position:shoulder});
 for(const attempt of ['absent','partial','stale']){
  f.setFrame([],attempt);f.ticks(50);
  assert.deepEqual((await s.advance(f.uid)).position,shoulder);
 }
 f.setFrame([]);f.ticks(50);
 assert.deepEqual((await s.advance(f.uid)).position,[8095131.8,8401320]);
 f.db.close();
});

test('real moving road vehicle footprint blocks an otherwise walkable step at the published stock route phase',async()=>{
 const from=[8095255,8401240],to=[8095270,8401240],tile=world.at(...from);
 const traffic=flows(tile,11800).map(roadVehicleFootprint).filter(Boolean);
 assert.equal(blocker('street',...from,world,true),undefined);
 assert.equal(blocker('street',...to,world,true),undefined);
 assert.equal(pedestrianVehicleBlocked(traffic,...from,from[0]+1.8,from[1]),true);
 const f=fixture({from,to}),s=f.make();
 f.setFrame(traffic);
 assert.ok(await s.start('tab-a',f.journey));
 f.ticks(50);
 assert.deepEqual(await s.advance(f.uid),{journey:f.journey,status:'blocked',position:from});
 f.setFrame([]);f.ticks(50);
 assert.deepEqual((await s.advance(f.uid)).position,[8095256.8,8401240]);
 f.db.close();
});

test('paused or changed clock revisions skip elapsed distance; cancellation survives stale worker CAS and cannot be restarted by a repeated confirmation',async()=>{
 const f=fixture(),s=f.make();
 await s.start('tab-a',f.journey);
 f.pause();f.ticks(0,0);
 assert.equal((await s.advance(f.uid)).status,'waiting');
 f.resume();f.ticks(50);
 assert.deepEqual((await s.advance(f.uid)).position,shoulder);
 f.ticks(50);
 assert.deepEqual((await s.advance(f.uid)).position,[8095131.8,8401320]);
 const old=f.store.read(f.uid);
 assert.equal((await s.cancel('tab-b',f.journey)).status,'cancelled');
 assert.equal(f.store.cas(f.uid,old,{...old,position:end},f.getScope()),false);
 f.ticks(50);
 assert.equal((await s.advance(f.uid)).status,'cancelled');
 assert.equal((await s.start('tab-b',f.journey)).status,'cancelled');
 f.db.close();
});

test('role changes, explicit ineligibility, or world epochs cannot inherit reads, steps, or old confirmations; real static walls refuse legs',async()=>{
 const f=fixture(),s=f.make();
 await s.start('tab-a',f.journey);
 f.update({generation:3,cid:'another-character'});
 f.ticks(50);
 assert.equal(await s.advance(f.uid),null);
 assert.equal(await s.read('tab-b'),null);
 assert.equal(await s.cancel('tab-b',f.journey),null);
 f.update({generation:2,cid:'bound-character',epoch:'other-initialization'});
 assert.equal(await s.advance(f.uid),null);
 f.update({epoch:'formal-v2',eligible:false});
 assert.equal(await s.advance(f.uid),null);
 f.db.close();
 const blocked=[7898460,8364121];
 const wall=fixture({from:blocked,to:[blocked[0]+2,blocked[1]+2]});
 assert.ok(blocker('street',...blocked,world,true));
 assert.equal(await wall.make().start('tab-a',wall.journey),null);
 assert.equal(wall.store.read(wall.uid),null);
 wall.db.close();
});

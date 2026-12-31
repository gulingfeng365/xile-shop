import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {blockKey,national} from '../../site/city2d-grid.js';
import {blocker,metroRiders} from '../../site/city2d-geometry.js';
import {connections,terminals} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {atG102JourneyNeighbor,g102JourneyNeighbor,railMotionProtocol,transitCabinLocation} from '../../site/city2d-rail-resume.js';

const near=[311,265], aisle=[420,402];
test('the visible G102 neighbor uses an existing rider and an unobstructed cabin approach',()=>{
 assert.deepEqual(metroRiders[1],[g102JourneyNeighbor.x,g102JourneyNeighbor.y]);
 assert.equal(atG102JourneyNeighbor(...aisle),false);
 assert.equal(atG102JourneyNeighbor(...near),true);
 const room=transitCabinLocation('高铁','G102','喜乐西站','松泽湖站')+':1';
 for(const [x,y] of [[420,345],[420,298],[397,275],[356,275],[311,265]]){
  assert.ok(!blocker(room,x,y,null,true));
 }
 const ui=readFileSync(new URL('../../site/city2d-transit.js',import.meta.url),'utf8');
 assert.match(ui,/ask\.hidden=replyLine\.hidden=!inside/);
 assert.match(ui,/op:'askNextStop',line:'G102',journey:seat\.id/);
});

for(const reversed of [false,true])test('G102 '+(reversed?'return':'outward')+' asks the existing passenger about the actual next stop',{skip:!national},async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const rider=await guest(db,123),stranger=await guest(db,41),refresh=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh),rider.id);
 const baseWorld=1700000000000,baseMotion=33000000000,state=create(baseWorld);
 for(const who of [rider,stranger]){
  act(state,who.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[who.id],{cid:'test-'+who.id,generation:2,energy:97});
 }
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,state.now-100000);
 db.prepare('UPDATE society_world SET version=7 WHERE singleton=1').run();
 const clock={protocol:railMotionProtocol,revision:3,motionMs:baseMotion,worldMs:baseWorld,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({});
 const origin='https://cabins.invalid',endpoint='/api/world/world63/society';
 function req(token,body=null,path=endpoint){
  return app.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{
   Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token
  },...(body?{body:JSON.stringify(body)}:{})}),env);
 }
 async function good(p){const r=await p,d=await r.json();assert.equal(r.status,200,d.error);return d}
 async function bad(p,re){const r=await p,d=await r.json();assert.equal(r.status,409,d.error);assert.match(d.error,re)}
 const present=(token,room,[x,y])=>good(req(token,{room,x,y},endpoint+'/presence'));
 function motion(at){clock.motionMs=at;clock.worldMs=baseWorld+Math.floor((at-baseMotion)*1.5)}
 const line=connections.find(r=>r.name==='G102'&&r.mode==='高铁');assert.equal(line.path.length,2);
 const [from,to]=reversed?line.path.slice().reverse():line.path;
 const gate=terminals.find(s=>s.name===from);
 const station='metro-'+blockKey(gate.i,gate.j)+':1';
 await present(rider.token,station,[metro2Gate.x,metro2Gate.y]);
 const board={type:'railLife',op:'board',line:line.name,from,to,request:'test-ask-board'};
 const trip=(await good(req(rider.token,board))).me.railJourney;
 assert.ok(trip.passenger);
 motion(trip.departMotion+500);
 const room=transitCabinLocation('高铁',line.name,from,to)+':1';
 const ask={type:'railLife',op:'askNextStop',line:'G102',journey:trip.id,request:'test-ask-stop'};
 await bad(req(rider.token,ask),/旅客旁/);
 await present(stranger.token,room,near);
 await bad(req(stranger.token,ask),/在途/);
 await present(rider.token,room,aisle);
 await bad(req(rider.token,ask),/旅客旁/);
 await present(rider.token,transitCabinLocation('高铁',line.name,to,from)+':1',near);
 await bad(req(rider.token,ask),/旅客旁/);
 await present(rider.token,room,near);
 await bad(req(rider.token,{...ask,journey:'other'}),/在途/);
 clock.paused=true;clock.rate=0;clock.revision++;
 await bad(req(rider.token,ask),/暂停/);
 clock.paused=false;clock.rate=1.5;clock.revision++;
 const asked=(await good(req(rider.token,ask))).me.railJourney;
 assert.equal(asked.nextStopInquiry.station,to);assert.equal(asked.nextStopInquiry.passenger,trip.passenger);
 assert.match(asked.nextStopInquiry.answer,new RegExp(to));
 assert.equal(asked.departMotion,trip.departMotion);assert.equal(asked.arriveMotion,trip.arriveMotion);
 assert.equal(asked.spoke,trip.spoke);
 assert.equal(asked.scene,trip.scene);
 assert.deepEqual((await good(req(refresh))).me.railJourney.nextStopInquiry,asked.nextStopInquiry);
 assert.equal((await good(req(refresh,ask))).replay,true);
 await bad(req(refresh,{...ask,request:'ask-again'}),/问过/);
 const greeted=(await good(req(rider.token,{type:'railLife',op:'talk',line:'G102',request:'test-ask-greet'}))).me.railJourney;
 assert.equal(greeted.spoke,true);assert.deepEqual(greeted.nextStopInquiry,asked.nextStopInquiry);
 motion(trip.arriveMotion);
 await bad(req(rider.token,{...ask,request:'ask-after-arrival'}),/在途/);
 assert.equal((await good(req(stranger.token))).me.railJourney,undefined);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,123);
 assert.deepEqual(db.prepare("SELECT delta FROM society_receipts WHERE actor=? ORDER BY version").all(rider.id).map(r=>r.delta),[0,0,0]);
});

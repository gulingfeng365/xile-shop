import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {blockKey,national} from '../../site/city2d-grid.js';
import {connections,terminals} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {atG102RestSeat,g102RestSeat,railMotionProtocol,transitCabinLocation} from '../../site/city2d-rail-resume.js';

test('the G102 seat belongs to the existing distinct, direction-specific cabin room',()=>{
 const room=transitCabinLocation('高铁','G102','喜乐西站','松泽湖站');
 assert.match(room,/^metro-ride-\d+$/);
 assert.notEqual(room,transitCabinLocation('高铁','G102','松泽湖站','喜乐西站'));
 assert.notEqual(room,transitCabinLocation('普通铁路','K102','喜乐西站','松泽湖站'));
 assert.equal(atG102RestSeat(420,402),false,'starting aisle is not the rest area');
 assert.equal(atG102RestSeat(g102RestSeat.x,g102RestSeat.y),true);
});

test('real G102 passenger gains bounded energy once after verified cabin rest; no ticket or funds are rewritten',{skip:!national},async t=>{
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
 function req(token=rider.token,body=null,path=endpoint){
  return app.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{
   Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+token
  },...(body?{body:JSON.stringify(body)}:{})}),env);
 }
 async function data(p){
  const r=await p,d=await r.json();assert.equal(r.status,200,d.error);return d
 }
 async function reject(p,message){
  const r=await p,d=await r.json();assert.equal(r.status,409,d.error);assert.match(d.error,message)
 }
 const present=(token,room,x,y)=>data(req(token,{room,x,y},endpoint+'/presence'));
 function motion(at){clock.motionMs=at;clock.worldMs=baseWorld+Math.floor((at-baseMotion)*1.5)}
 const line=connections.find(r=>r.name==='G102'&&r.mode==='高铁'),[from,to]=line.path;
 const gate=terminals.find(s=>s.name===from);
 await present(rider.token,'metro-'+blockKey(gate.i,gate.j)+':1',metro2Gate.x,metro2Gate.y);
 const board={type:'railLife',op:'board',line:line.name,from,to,request:'cabin-test-board'};
 const trip=(await data(req(rider.token,board))).me.railJourney;
 motion(trip.departMotion+500);
 const room=transitCabinLocation('高铁',trip.line,trip.from,trip.to)+':1';
 const begin={type:'railLife',op:'cabinRest',line:'G102',journey:trip.id,request:'cabin-test-begin'};
 const finish={...begin,op:'cabinRestFinish',request:'cabin-test-finish'};
 await reject(req(stranger.token,begin),/在途/);
 await reject(req(rider.token,begin),/小憩位/);
 await present(rider.token,room,420,402);
 await reject(req(rider.token,begin),/小憩位/);
 await present(rider.token,room,g102RestSeat.x,g102RestSeat.y);
 await reject(req(rider.token,{...begin,journey:'not-this-trip'}),/在途/);
 const start=(await data(req(rider.token,begin))).me;
 assert.equal(start.energy,97);assert.equal(start.railJourney.cabinRest.readyMotion,clock.motionMs+g102RestSeat.duration);
 assert.equal((await data(req(rider.token,begin))).replay,true);
 assert.equal((await data(req(refresh))).me.railJourney.cabinRest.readyMotion,start.railJourney.cabinRest.readyMotion);
 motion(start.railJourney.cabinRest.readyMotion-1);
 await reject(req(refresh,finish),/没结束/);
 motion(start.railJourney.cabinRest.readyMotion);
 clock.paused=true;clock.rate=0;clock.revision++;
 await reject(req(refresh,finish),/暂停/);
 clock.paused=false;clock.rate=1.5;clock.revision++;
 await present(refresh,'street',420,402);
 await reject(req(refresh,finish),/小憩位/);
 await present(refresh,room,g102RestSeat.x,g102RestSeat.y);
 const restored=(await data(req(refresh,finish))).me;
 assert.equal(restored.energy,100);
 assert.equal(restored.railJourney.cabinRest.recovered,3);
 assert.equal(restored.railJourney.arriveMotion,trip.arriveMotion);
 const replay=await data(req(rider.token,finish));
 assert.equal(replay.replay,true);assert.equal(replay.me.energy,100);
 await reject(req(refresh,{...finish,request:'again-cabin-finish'}),/已领取/);
 assert.equal((await data(req(stranger.token))).me.railJourney,undefined);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,123);
 assert.deepEqual(db.prepare("SELECT delta FROM society_receipts WHERE actor=? ORDER BY version").all(rider.id).map(r=>r.delta),[0,0,0]);
});

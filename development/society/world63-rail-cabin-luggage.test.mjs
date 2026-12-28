import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {blockKey,national} from '../../site/city2d-grid.js';
import {connections,terminals} from '../../site/city2d-hubs.js';
import {metro2Gate} from '../../site/city2d-corridors.js';
import {g102LuggageCooldown,g102LuggageRelief,g102RackApproaches} from '../../site/city2d-g102-cabin.js';
import {railMotionProtocol,transitCabinLocation} from '../../site/city2d-rail-resume.js';

const aisle=[420,402];
const left=[Math.round(g102RackApproaches[0].x),g102RackApproaches[0].y];
const right=[Math.round(g102RackApproaches[1].x),g102RackApproaches[1].y];

for(const reversed of [false,true])test('G102 '+(reversed?'return':'outward')+' stows and retrieves luggage at a real rack with carry, stamina and ride invariants',{skip:!national},async t=>{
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
 const line=connections.find(r=>r.name==='G102'&&r.mode==='高铁');
 const [from,to]=reversed?line.path.slice().reverse():line.path;
 const gate=terminals.find(s=>s.name===from);
 await present(rider.token,'metro-'+blockKey(gate.i,gate.j)+':1',metro2Gate.x,metro2Gate.y);
 const board={type:'railLife',op:'board',line:line.name,from,to,request:'luggage-test-board'};
 const trip=(await data(req(rider.token,board))).me.railJourney;
 assert.deepEqual(trip.cabinLuggage,{carrying:true,stowed:false});
 motion(trip.departMotion+500);
 const room=transitCabinLocation('高铁',trip.line,trip.from,trip.to)+':1';
 const stow={type:'railLife',op:'cabinLuggageStow',line:'G102',journey:trip.id,request:'luggage-test-stow'};
 const retrieve={type:'railLife',op:'cabinLuggageRetrieve',line:'G102',journey:trip.id,request:'luggage-test-retrieve'};
 await reject(req(stranger.token,stow),/在途/);
 await reject(req(rider.token,stow),/行李架/);
 await present(rider.token,room,...aisle);
 await reject(req(rider.token,stow),/行李架/);
 await present(rider.token,transitCabinLocation('高铁',trip.line,trip.to,trip.from)+':1',...left);
 await reject(req(rider.token,stow),/行李架/);
 await present(rider.token,room,...left);
 await reject(req(rider.token,{...stow,journey:'not-this-trip'}),/在途/);
 clock.paused=true;clock.rate=0;clock.revision++;
 await reject(req(rider.token,stow),/暂停/);
 clock.paused=false;clock.rate=1.5;clock.revision++;
 const stowed=(await data(req(rider.token,stow))).me;
 assert.equal(stowed.energy,97+g102LuggageRelief);
 assert.equal(stowed.railJourney.cabinLuggage.carrying,false);
 assert.equal(stowed.railJourney.cabinLuggage.stowed,true);
 assert.equal(stowed.railJourney.cabinLuggage.rack,0);
 assert.equal(stowed.railJourney.cabinLuggage.recovered,g102LuggageRelief);
 assert.equal(stowed.railJourney.arriveMotion,trip.arriveMotion);
 assert.equal(stowed.railJourney.departMotion,trip.departMotion);
 assert.equal(stowed.railJourney.id,trip.id);
 assert.equal((await data(req(rider.token,stow))).replay,true);
 assert.equal((await data(req(refresh))).me.railJourney.cabinLuggage.stowed,true);
 assert.equal((await data(req(refresh))).me.energy,99);
 await reject(req(refresh,{...stow,request:'stow-again'}),/稍后再试/);
 await reject(req(refresh,retrieve),/稍后再试/);
 motion(clock.motionMs+g102LuggageCooldown);
 await reject(req(refresh,{...stow,request:'stow-after-cooldown'}),/已经放/);
 await present(refresh,room,...right);
 await reject(req(refresh,retrieve),/那一侧/);
 await present(refresh,room,...left);
 const retrieved=(await data(req(refresh,retrieve))).me;
 assert.equal(retrieved.energy,99);
 assert.equal(retrieved.railJourney.cabinLuggage.carrying,true);
 assert.equal(retrieved.railJourney.cabinLuggage.stowed,false);
 assert.equal(retrieved.railJourney.arriveMotion,trip.arriveMotion);
 assert.equal((await data(req(rider.token,retrieve))).replay,true);
 motion(clock.motionMs+g102LuggageCooldown);
 await present(refresh,room,...right);
 const restow=(await data(req(refresh,{...stow,request:'luggage-test-restow'}))).me;
 assert.equal(restow.energy,99);
 assert.equal(restow.railJourney.cabinLuggage.rack,1);
 assert.equal(restow.railJourney.cabinLuggage.recovered,g102LuggageRelief);
 motion(trip.arriveMotion);
 await reject(req(refresh,{...retrieve,request:'retrieve-after-arrival'}),/在途/);
 assert.equal((await data(req(stranger.token))).me.railJourney,undefined);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(rider.id).deposit,123);
 assert.deepEqual(db.prepare("SELECT delta FROM society_receipts WHERE actor=? ORDER BY version").all(rider.id).map(r=>r.delta),[0,0,0,0]);
});

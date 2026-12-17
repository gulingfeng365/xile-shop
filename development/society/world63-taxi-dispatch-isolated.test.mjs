import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {hash} from './worker.mjs';
import {isolatedTaxiDispatch,taxiFixtureSchema} from './world63-taxi-dispatch-isolated.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
const world=expand(region(simulate(0)),0,()=>{});
const spot={x:7843467,y:8347109,heading:0};
const walk=(s=1)=>({x:spot.x,y:spot.y+35*s,room:'street',floor:0});
async function setup(t){
 assert.equal(process.env.CITY_NATIONAL,'1');
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec('PRAGMA foreign_keys=ON');
 for(const file of ['schema.sql','migrations/youdan-bank.sql','migrations/city2d-society.sql'])
  db.exec(readFileSync(new URL('../../database/'+file,import.meta.url),'utf8'));
 db.exec(taxiFixtureSchema);
 const epoch='national-initial-world.formal.v1',epochAt=1802479753842;
 const now={protocol:'world63-dual-phase-v1',paused:false,rate:1.5,real:1810000000000,motion:1000,revision:4};
 const run=(s,...a)=>db.prepare(s).run(...a);
 run("INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms) VALUES('',?,'initial-national-world',0,1,?)",epoch,epochAt);
 run("INSERT INTO society_world VALUES(1,1,'{}')");
 run("INSERT INTO r57_taxi_operator VALUES('demo-operator',1)");
 const tokens={};
 for(const who of ['a','b']){
  run("INSERT INTO users VALUES(?,?,'','',1000,'')",who,who);
  run("INSERT INTO society_entities VALUES('people',?,1,?)",who,JSON.stringify({cid:'cid-'+who,generation:2}));
  tokens[who]=crypto.randomUUID();
  run("INSERT INTO sessions VALUES(?,?,'2099-01-01','')",await hash(tokens[who]),who);
  run(`INSERT INTO r57_taxi_quote VALUES(?,?,?,2,?,?,'demo-operator','tariff7',17,'test-curb',?,?,'test-dest',?)`,
   'q'+who,who,'cid-'+who,epoch,epochAt,spot.x,spot.y,now.real+60000);
 }
 const unit={unit:'taxi41',driver:'driver1',pose:spot,accepted:true,inService:true,routeConfirmed:true,seats:1};
 let quote=null,source=null;
 const api=isolatedTaxiDispatch({db,world,clock:()=>({...now}),observe:c=>source?.(c),approvedTariff:()=>quote});
 const setupFleet=()=>run("INSERT INTO r57_taxi_unit VALUES('taxi41','demo-operator','v-sun',1)");
 const req=(who,op,q='q'+who)=>api(new Request('https://isolated.invalid/taxi?x=2&y=2&uid=a',{
  method:['board-read','ride-read','map-resume','finder-read'].includes(op)?'GET':'POST',headers:tokens[who]?{Cookie:'test=x; __Host-xile_session='+tokens[who]}:{},
  ...(['board-read','ride-read','map-resume','finder-read'].includes(op)?{}:{body:JSON.stringify({quote:q,position:spot,available:[unit]})})
 }),op,q);
 const dispatch=(overrides={})=>bound=>({...bound,complete:true,motion:now.motion,passenger:walk(),available:[unit],...overrides});
 const arrival=(heading,side,overrides={})=>bound=>({...bound,complete:true,motion:now.motion,passenger:walk(side),
  obstaclesFrom:now.motion-200,obstaclesThrough:now.motion,swept:[],
  vehicle:{...spot,heading,id:'taxi41',driver:'driver1',speed:0,rightDoorOpen:true,seats:1,
   before:{...spot,heading,speed:0,motion:now.motion-200}},...overrides});
 const ledger=()=>['orders','wallet_ledger','society_presence'].map(k=>db.prepare('SELECT COUNT(*) n FROM '+k).get().n
 ).concat(db.prepare('SELECT SUM(balance) AS value FROM users').get().value);
 return {db,now,unit,setupFleet,req,dispatch,arrival,ledger,source:f=>{source=f},tariff:(a=17)=>{quote={version:'tariff7',amount:a}}};
}
test('no approved tariff, trusted pickup, registered cab or accepting driver: no assignment',async t=>{
 const f=await setup(t),before=f.ledger();
 assert.equal((await f.req('none','request','qa')).code,'sign-in-required');
 assert.equal((await f.req('b','request','qa')).code,'quote-unavailable');
 assert.equal((await f.req('a','request')).code,'approved-fare-unavailable');
 f.tariff(1);assert.equal((await f.req('a','request')).code,'approved-fare-unavailable');
 f.tariff();assert.equal((await f.req('a','request')).code,'pickup-unverified');
 f.source(f.dispatch());assert.equal((await f.req('a','request')).code,'no-confirmed-vehicle');
 f.setupFleet();f.source(f.dispatch({available:[{...f.unit,accepted:false}]}));
 assert.equal((await f.req('a','request')).code,'no-confirmed-vehicle');
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM r57_taxi_order').get().n,0);
 assert.deepEqual(f.ledger(),before);
});
test('two accounts compete for one existing taxi; replay, cancellation and expiry do not charge',async t=>{
 const f=await setup(t),before=f.ledger();
 f.tariff();f.setupFleet();f.source(f.dispatch());
 const two=await Promise.all([f.req('a','request'),f.req('b','request')]);
 assert.equal(two.filter(x=>x.ok).length,1);
 assert.equal(two.filter(x=>x.code==='no-confirmed-vehicle').length,1);
 const won=two[0].ok?'a':'b',lost=won==='a'?'b':'a';
 assert.equal((await f.req(won,'request')).replayed,true);
 assert.equal((await f.req(lost,'cancel','q'+won)).code,'quote-unavailable');
 assert.equal((await f.req(won,'cancel')).status,'cancelled');
 assert.equal((await f.req(won,'cancel')).replayed,true);
 assert.equal((await f.req(won,'request')).code,'assignment-ended');
 assert.equal((await f.req(lost,'request')).unit,'taxi41');
 f.now.real+=60001;
 assert.equal((await f.req(lost,'board-read')).code,'approved-fare-unavailable');
 assert.deepEqual(f.ledger(),before);
});
test('the exact assigned cab must be stopped with a clear right-body door in both directions',async t=>{
 const f=await setup(t),before=f.ledger();
 f.tariff();f.setupFleet();f.source(f.dispatch());assert.equal((await f.req('a','request')).ok,true);
 f.now.motion+=300;
 assert.equal((await f.req('a','board-read')).code,'taxi-not-at-stop');
 for(const [head,right] of [[0,1],[Math.PI,-1]]){
  f.source(f.arrival(head,-right));assert.equal((await f.req('a','board-read')).code,'right-door-unavailable');
  f.source(f.arrival(head,right,{obstaclesThrough:f.now.motion-1}));
  assert.equal((await f.req('a','board-read')).code,'taxi-not-at-stop');
  f.source(f.arrival(head,right,{swept:[{...spot,halfLength:3,halfWidth:3,level:'surface'}]}));
  assert.equal((await f.req('a','board-read')).code,'right-door-unavailable');
  f.source(f.arrival(head,right));assert.deepEqual(await f.req('a','board-read'),{ok:true,status:'door-ready',unit:'taxi41'});
 }
 assert.equal(f.db.prepare('SELECT status FROM r57_taxi_order').get().status,'assigned');
 assert.deepEqual(f.ledger(),before);
});

test('one same-vehicle seat signs in, follows real identity, and leaves only at the verified right-side destination',async t=>{
 const f=await setup(t),before=f.ledger(),dest={x:7843947,y:8347174,heading:0};
 f.tariff();f.setupFleet();f.source(f.dispatch());assert.equal((await f.req('a','request')).ok,true);
 f.now.motion+=300;
 const arrival=f.arrival(0,1);
 f.source(c=>({...arrival(c),seat:1,alreadySeated:false,seatEmpty:true}));
 assert.equal((await f.req('a','board')).code,'dropoff-unverified');
 f.db.prepare("INSERT INTO r58_taxi_destination VALUES('qa','test-dest',?,?)").run(dest.x,dest.y);
 f.source(c=>({...arrival(c),seat:30,alreadySeated:false,seatEmpty:true}));
 assert.equal((await f.req('a','board')).code,'seat-unavailable');
 f.source(c=>({...arrival(c),seat:1,alreadySeated:false,seatEmpty:true}));
 assert.deepEqual(await f.req('a','board'),{ok:true,status:'seated',unit:'taxi41',seat:1,replayed:false});
 assert.equal((await f.req('a','board')).replayed,true);
 assert.equal((await f.req('a','cancel')).code,'no-assignment');
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM r58_taxi_seat').get().n,1);
 const startMotion=f.now.motion;
 f.source(f.dispatch());assert.equal((await f.req('b','request')).code,'no-confirmed-vehicle');
 f.now.motion+=2500;
 const rideFrame=(readyAt=spot,changes={})=>c=>{
  const proof={quote:'qa',seat:1,occupiedByCID:'cid-a',fromMotion:startMotion,continuous:true,arrivedAt:'test-dest'};
  const base=f.arrival(0,1)(c),v={...base.vehicle,...readyAt};
  return {...base,vehicle:{...v,before:{...v,motion:f.now.motion-200}},
   exit:{...readyAt,y:readyAt.y+35,room:'street',floor:0},rideProof:proof,...changes};
 };
 f.source(rideFrame(spot,{rideProof:{quote:'qa',seat:1}}));
 assert.equal((await f.req('a','ride-read')).code,'current-ride-unverified');
 f.source(c=>{const v=rideFrame(spot)(c);return {...v,vehicle:{...v.vehicle,id:'new-unit'}}});
 assert.equal((await f.req('a','ride-read')).code,'current-ride-unverified');
 f.source(rideFrame(spot));
 assert.deepEqual(await f.req('a','ride-read'),{ok:true,status:'seated',unit:'taxi41',seat:1,follow:spot});
 assert.equal((await f.req('b','ride-read','qa')).code,'quote-unavailable');
 assert.equal((await f.req('a','alight')).code,'dropoff-unverified','parked at departure does not count as arrival');
 f.source(rideFrame(dest,{exit:{x:dest.x,y:dest.y-35,room:'street',floor:0}}));
 assert.equal((await f.req('a','alight')).code,'right-door-unavailable');
 f.source(rideFrame(dest));
 assert.deepEqual(await f.req('a','alight'),{ok:true,status:'arrived',unit:'taxi41',exit:{x:dest.x,y:dest.y+35},replayed:false});
 assert.equal((await f.req('a','alight')).replayed,true);
 assert.equal((await f.req('a','ride-read')).status,'arrived');
 assert.equal(f.db.prepare('SELECT status FROM r57_taxi_order').get().status,'arrived');
 assert.ok(f.db.prepare('SELECT arrived_motion FROM r58_taxi_seat').get().arrived_motion);
 f.source(f.dispatch());assert.equal((await f.req('b','request')).unit,'taxi41');
 assert.deepEqual(f.ledger(),before);
});

test('dashboard re-enters without a browser quote and never invents the missing same-car scene',async t=>{
 const f=await setup(t);const before=f.ledger();
 assert.equal((await f.req('none','map-resume','client-cid')).code,'sign-in-required');
 assert.equal((await f.req('a','map-resume','client-guess')).status,'none');
 f.tariff();f.setupFleet();f.source(f.dispatch());
 assert.equal((await f.req('a','request')).ok,true);
 const assigned=await f.req('a','map-resume','not-qa');
 assert.equal(assigned.status,'awaiting-pickup');assert.equal(assigned.quote,'qa');
 assert.equal(Object.hasOwn(assigned,'follow'),false);
 assert.equal((await f.req('b','map-resume','qa')).status,'none');
 const dest={x:7843947,y:8347174,heading:0};
 f.db.prepare("INSERT INTO r58_taxi_destination VALUES('qa','test-dest',?,?)").run(dest.x,dest.y);
 f.now.motion+=300;
 f.source(c=>({...f.arrival(0,1)(c),seat:1,alreadySeated:false,seatEmpty:true}));
 assert.equal((await f.req('a','board')).status,'seated');
 const boarded=f.now.motion;
 f.now.real+=61000; // quote expired while the already seated passenger continues
 f.now.motion+=2500;
 const claim=()=>f.db.prepare("SELECT status,(SELECT COUNT(*) FROM r58_taxi_seat WHERE arrived_motion IS NULL) AS active FROM r57_taxi_order WHERE quote='qa'").get();
 f.source(null);
 const stalled=await f.req('a','map-resume','');
 assert.equal(stalled.status,'awaiting-scene');assert.equal(stalled.unit,'taxi41');
 assert.equal(stalled.seat,1);assert.equal(Object.hasOwn(stalled,'follow'),false);
 Object.assign(f.now,{paused:true,rate:0});
 assert.equal((await f.req('a','map-resume')).status,'paused-onboard');
 assert.deepEqual({...claim()},{status:'seated',active:1});
 Object.assign(f.now,{paused:false,rate:1.5});
 const onRoad=(v,point=spot)=>c=>{
  const frame=f.arrival(0,1)(c),vehicle={...frame.vehicle,...point,id:v};
  return {...frame,vehicle:{...vehicle,before:{...vehicle,motion:f.now.motion-200}},
   exit:{...point,y:point.y+35,room:'street',floor:0},rideProof:{
    quote:'qa',seat:1,occupiedByCID:'cid-a',fromMotion:boarded,continuous:true,arrivedAt:'test-dest'
   }};
 };
 f.source(onRoad('wrong-taxi'));assert.equal((await f.req('a','map-resume')).status,'awaiting-scene');
 f.source(onRoad('taxi41'));
 const resumed=await f.req('a','map-resume','untrusted');
 assert.equal(resumed.status,'riding');assert.equal(resumed.quote,'qa');
 assert.deepEqual(resumed.follow,{...spot,motion:f.now.motion});
 assert.equal((await f.req('b','map-resume','qa')).status,'none');
 f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='a'").run(JSON.stringify({cid:'new-cid',generation:3}));
 assert.equal((await f.req('a','map-resume')).status,'none');
 f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='a'").run(JSON.stringify({cid:'cid-a',generation:2}));
 f.source(onRoad('taxi41',dest));
 assert.equal((await f.req('a','alight')).status,'arrived');
 const arrived=await f.req('a','map-resume','another-guess');
 assert.equal(arrived.status,'arrived');assert.equal(Object.hasOwn(arrived,'follow'),false);
 assert.deepEqual({...claim()},{status:'arrived',active:0});
 assert.deepEqual(f.ledger(),before);
});

test('Finder reads one approved live taxi option without allocating a ride or money',async t=>{
 const f=await setup(t),before=f.ledger();
 const op='finder-read';
 assert.equal((await f.req('none',op,'qa')).code,'sign-in-required');
 assert.equal((await f.req('b',op,'qa')).code,'quote-unavailable');
 assert.equal((await f.req('a',op)).code,'approved-fare-unavailable');
 f.tariff();f.setupFleet();
 f.db.prepare("INSERT INTO r58_taxi_destination VALUES('qa','test-dest',7843947,8347174)").run();
 const access={from:walk(),to:{x:spot.x,y:spot.y},stop:'test-curb',destination:'test-dest',walkable:true,distance:35};
 const cab={...f.unit,stop:'test-curb',destination:'test-dest'};
 const dispatch=(overrides={})=>f.dispatch({pickupAccess:access,available:[cab],...overrides});
 f.source(dispatch({pickupAccess:undefined}));
 assert.equal((await f.req('a',op)).code,'pickup-or-dropoff-unverified');
 f.source(dispatch({available:[{...cab,accepted:false}]}));
 assert.equal((await f.req('a',op)).code,'no-confirmed-vehicle');
 f.source(dispatch({available:[{...cab,destination:'different-stop'}]}));
 assert.equal((await f.req('a',op)).code,'no-confirmed-vehicle');
 f.source(dispatch({motion:f.now.motion-401}));
 assert.equal((await f.req('a',op)).code,'pickup-or-dropoff-unverified');
 f.source(dispatch());
 const option={ok:true,status:'available-option',mode:'出租车',quote:'qa',tariff:'tariff7',amount:17,
  pickup:{id:'test-curb',x:spot.x,y:spot.y},destination:'test-dest',expires:f.now.real+60000};
 assert.deepEqual(await f.req('a',op),option);
 assert.equal(f.db.prepare('SELECT count(*) n FROM r57_taxi_order').get().n,0);
 assert.deepEqual(f.ledger(),before);
 assert.deepEqual(await f.req('a',op),option);
 assert.equal((await f.req('a','request')).status,'assigned');
 assert.equal((await f.req('a',op)).code,'assignment-already-exists');
 assert.deepEqual(f.ledger(),before);
 f.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='a'")
  .run(JSON.stringify({cid:'cid-new',generation:3}));
 assert.equal((await f.req('a',op)).code,'quote-unavailable');
});

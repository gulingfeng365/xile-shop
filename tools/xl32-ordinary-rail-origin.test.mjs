import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
const app=world63OwnerEntry({});
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {readState} from '../development/society/storage.mjs';
import {readAuthority} from '../development/society/authority-read.mjs';
import {readFormalMotionContext,formalMotionContextAuthority} from '../development/society/world63-pop-formal-local-scene-feed.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
import {parkingHeadFence,readParkingFootProof} from '../development/society/world63-parking-foot-proof.mjs';
import {fleet,quoteCar} from '../site/city2d-fleet.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {legalRegisteredPark,registeredParkingMotion,verifiedParkingResume} from '../development/society/world63-vehicle-parking.mjs';
import {waterIncidentAction} from '../development/society/world63-vehicle-water.mjs';
import {connections,terminals} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {ordinaryRailOriginAuthority,initializeOrdinaryRailFoot} from '../development/society/world63-ordinary-rail-origin.mjs';
test('old ordinary player without car obtains first formal foot head only from genuine completed rail and explicit exit',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const a=await guest(env.db,5000),b=await guest(env.db,5000);let now=3600000,motion=0;
 env.WORLD63_DUAL_PHASE='isolated-v1';env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:motion});
 for(const who of [a,b])await processWorld(env,who.id,{type:'stride',request:crypto.randomUUID(),run:false});
 env.db.prepare("UPDATE society_receipts SET request_id='national-initial-world.formal.v1',command='initial-national-world',actor='' WHERE version=1").run();
 // Explicit disposable local identities only; the real source motion ledger
 // and triggers—not a fake observer response—issue the legitimate proof.
 for(const [who,cid]of [[a,'fixture-a-cid'],[b,'fixture-b-cid']])assert.equal(env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?,'$.generation',1) WHERE kind='people' AND entity_id=?").run(cid,who.id).changes,1);
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-pop-formal-generated-admission-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-c38-formal-allocation-candidate.sql',import.meta.url),'utf8'));
 env.db.exec(readFileSync(new URL('../development/society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1'});env[existingWorld63]=true;
 const origin='https://registered-parking-proof.invalid';
 const call=async(who,body,status=200,suffix='')=>{
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  const data=await r.json();assert.equal(r.status,status,JSON.stringify({error:data.error,op:body?.op}));return data
 };

 const line=connections.find(q=>q.name==='G102'),from='松泽湖站',to='喜乐西站',station=terminals.find(q=>q.name===from),arrivalStation=terminals.find(q=>q.name===to);
 const feed=(who,room,x,y)=>call(who,{room,x,y,vehicle:false,style:'',driving:false},200,'/presence');
 const room='metro-'+blockKey(arrivalStation.i,arrivalStation.j)+':1';
 assert.equal((await initializeOrdinaryRailFoot(env,a.id,ordinaryRailOriginAuthority)).code,'disabled');
 env.WORLD63_ORDINARY_RAIL_FOOT_ORIGIN='owner-approved-ordinary-rail-foot-v1';
 await feed(b,room,420,499);assert.equal((await initializeOrdinaryRailFoot(env,b.id,ordinaryRailOriginAuthority)).code,'no-recent-committed-rail-arrival');
 await feed(a,'metro-'+blockKey(station.i,station.j)+':1',metro2Gate.x,metro2Gate.y);
 const board=await call(a,{type:'railLife',op:'board',line:line.name,from,to,request:crypto.randomUUID()});assert.ok(board.me.railJourney.id);
 motion=board.me.railJourney.arriveMotion+2000;now+=Math.round(line.seconds*1500)+5000;
 const req=crypto.randomUUID(),arrived=await call(a,{type:'railLife',op:'arrive',line:line.name,journey:board.me.railJourney.id,request:req});
 assert.ok(arrived.me.railHistory[0].id);assert.equal(arrived.me.caravan,undefined);
 await feed(a,room,420,440);assert.equal((await initializeOrdinaryRailFoot(env,a.id,ordinaryRailOriginAuthority)).code,'actual-matching-station-exit-required');
 await feed(a,room,420,499);
 const result=await initializeOrdinaryRailFoot(env,a.id,ordinaryRailOriginAuthority);assert.equal(result.ok,true,JSON.stringify(result));
 const head=env.db.prepare("SELECT x,y,cid,generation,seq,last_request FROM world63_formal_motion_heads WHERE subject_kind='player' AND subject_key=?").get(a.id);
 assert.deepEqual([head.x,head.y],[7893290,8346600]);assert.equal(head.cid,'fixture-a-cid');assert.equal(head.generation,1);
 const receipt=env.db.prepare("SELECT kind,source_receipt FROM world63_formal_motion_receipts WHERE subject_kind='player' AND subject_key=?").get(a.id);
 assert.equal(receipt.kind,'verified-arrival-anchor');assert.equal(receipt.source_receipt,'rail-arrival:'+req);
 assert.equal((await initializeOrdinaryRailFoot(env,a.id,ordinaryRailOriginAuthority)).code,'existing-position-owner');
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM world63_formal_motion_heads WHERE subject_kind='player'").get().n,1);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM world63_formal_motion_receipts WHERE subject_kind='player'").get().n,1);
 assert.equal((await call(a)).account.deposit,arrived.account.deposit);assert.equal(env.WORLD63_FORMAL_ENCOUNTER_ACTIVE,undefined);
 console.log('actual ordinary old player rail initial owner',JSON.stringify({position:[head.x,head.y],ownedCar:false,realTicketAndArrival:true,actualCurrentExit:true,headAndReceipt:true,rawDenied:true,replayDenied:true,noSpecialScope:true,noExtraCharge:true}));
});

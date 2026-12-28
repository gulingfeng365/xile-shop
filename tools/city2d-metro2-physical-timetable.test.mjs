import assert from 'node:assert/strict';
import {test} from 'node:test';
import {metro2Name,metro2Stops,metro2Dwell,metro2Run,metro2LegacyRun,metro2SampleAtMotion,metro2JourneyDuration} from '../site/city2d-corridors.js';
import {stops} from '../site/city2d-transit.js';
import {width,originY} from '../site/city2d-region.js';
import {kilometres} from '../site/city2d-grid.js';

test('mapped 2.103 km station pair uses realistic physical duration independent of calendar',()=>{
 const a=stops.get(metro2Stops[0]),b=stops.get(metro2Stops[1]);
 const distance=kilometres(Math.hypot((a.i-b.i)*width,originY(a.j)-originY(b.j)));
 assert.ok(distance>2.1&&distance<2.11);
 const speed=distance/(metro2Run/50/3600000);
 assert.ok(speed>45&&speed<60);
 assert.equal(metro2Dwell/50,20000);
 const open=metro2SampleAtMotion(1000),late=metro2SampleAtMotion(19000);
 assert.ok(open.docked&&open.doors>=.8&&late.docked&&late.doors>=.8);
 const travel=metro2SampleAtMotion(20000+75000);
 assert.equal(travel.docked,false);assert.equal(travel.fraction,.5);
 assert.equal(metro2SampleAtMotion(170000).from,metro2Stops[1]);
});
test('accepted old journeys resume original physical anchors, new services have distinct ID',()=>{
 const old={id:metro2Name+':0',from:metro2Stops[0],to:metro2Stops[1],depart:200000,until:450000};
 const next=metro2SampleAtMotion(1000);
 assert.notEqual(next.id,old.id);
 assert.equal(metro2JourneyDuration(old),metro2LegacyRun);
 assert.equal(metro2JourneyDuration(next),metro2Run);
 assert.equal(metro2JourneyDuration({...old,until:old.until+1}),null);
 assert.equal(metro2JourneyDuration({...old,to:old.from}),null);
 assert.equal(metro2JourneyDuration({...old,depart:-1}),null);
});

import {guest,sandbox} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
test('pre-cutover persisted five-second ride completes once at its unchanged deadline',async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const player=await guest(db,123);
 const motionMs=33000000000,worldMs=1700000000000;
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const state=create(worldMs);act(state,player.id,{type:'shop',firm:6,price:18});
 const depart=motionMs*50-125000,until=depart+metro2LegacyRun;
 const ride={id:metro2Name+':'+(depart-200000),from:metro2Stops[0],to:metro2Stops[1],depart,until,generation:2,motionProtocol:clock.protocol};
 Object.assign(state.people[player.id],{cid:'fixture-'+player.id,generation:2,metro2Journey:ride});
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({}),origin='https://example.invalid';
 const req=(body=null)=>app.fetch(new Request(origin+'/api/world/world63/society',{method:body?'POST':'GET',headers:{Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+player.token},...(body?{body:JSON.stringify(body)}:{})}),env);
 const saved=await (await req()).json();assert.deepEqual(saved.me.metro2Journey,ride);
 const command={type:'metro2',op:'arrive',service:ride.id,request:'legacy-timetable-arrival1'};
 clock.motionMs=until/50-1;clock.worldMs+=Math.floor((clock.motionMs-motionMs)*1.5);
 assert.equal((await req(command)).status,409);
 clock.motionMs++;clock.worldMs+=2;
 const accepted=await req(command);assert.equal(accepted.status,200);
 const result=await accepted.json();assert.equal(result.me.metro2Journey,undefined);assert.equal(result.me.metro2History.id,ride.id);
 assert.equal((await req({...command,request:'legacy-timetable-arrival2'})).status,409);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(player.id).deposit,123);
});

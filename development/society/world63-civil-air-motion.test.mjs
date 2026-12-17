import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {aircraft,flightGate,flightPlan,flightPending,confirmedFlight,civilAirPassage,pilot} from '../../site/city2d-aviation.js';

test('official manual civil helicopter uses formal 1.5x phases and the original paid dispatch to confirm arrival once',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const own=await guest(db,500),other=await guest(db,300),old=await guest(db,1000),reopen=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopen),own.id);
 const realStart=19000000,worldStart=1800000000000,state=create(worldStart);
 for(const p of [own,other,old]){
  act(state,p.id,{type:'shop',firm:6,price:18});
  Object.assign(state.people[p.id],{cid:'fixture-'+p.id,generation:2});
 }
 const saved={origin:0,destination:1,model:0,until:worldStart+flightPlan(0,1,0).line.seconds*50000};
 state.people[old.id].flight=saved;
 db.prepare('INSERT INTO society_world VALUES (1,7,?)').run(JSON.stringify(state));
 const clock={protocol:'world63-dual-phase-v1',revision:2,worldMs:worldStart,motionMs:realStart,rate:1.5,paused:false};
 const at=motion=>{clock.motionMs=motion;clock.worldMs=worldStart+Math.ceil((motion-realStart)*1.5)};
 const entry=world63OwnerEntry({}),o='https://example.invalid';
 const base=o+'/api/world/world63/society';
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const req=(uid,body)=>entry.fetch(new Request(base,{method:body?'POST':'GET',headers:{
  Origin:o,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+uid},
  ...(body?{body:JSON.stringify(body)}:{})}),env);
 const balance=p=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(p.id).deposit;
 const cmd={type:'flight',request:'private-civil-flight-1',origin:0,destination:1,model:0};
 assert.equal((await req(own.token,cmd)).status,409);
 const gate=flightPlan(0,1,0).gate;
 const place=p=>db.prepare('INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
  .run(p.id,gate,flightGate.x,flightGate.y,0,Date.now(),'fixture-'+p.id);
 for(const p of [own,other,old])place(p);
 assert.equal((await req(other.token,{...cmd,model:1})).status,409);
 assert.equal((await req(other.token,{...cmd,model:3})).status,409);
 assert.equal(balance(other),300);
 assert.deepEqual((await (await req(old.token)).json()).me.flight,saved);
 assert.equal((await req(old.token,{...cmd,request:'no-overlap-legacy'})).status,409);
 const begin=await req(own.token,cmd);assert.equal(begin.status,200,JSON.stringify(await begin.clone().json()));
 const response=await begin.json(),f=response.me.flight,plan=confirmedFlight(response,cmd);
 assert.ok(plan);
 assert.equal(f.departMotion,realStart);
 const timeMs=Math.ceil((300+3600*plan.line.km/aircraft[0].speed)*1000/1.5);
 assert.equal(f.arriveMotion,realStart+timeMs);
 assert.equal(f.until,worldStart+Math.ceil(timeMs*1.5));
 assert.equal(plan.line.motionRate,1.5);
 assert.equal(balance(own),500-aircraft[0].fee);
 assert.equal((await (await req(reopen,cmd)).json()).replay,true);
 assert.equal(balance(own),455);
 assert.equal((await req(own.token,{...cmd,request:'same-account-another-flight'})).status,409);
 const record=(await (await req(reopen)).json()).me;
 assert.deepEqual(record.flight,f);
 assert.deepEqual(civilAirPassage(record.flight,record.generation).line,plan.line);
 assert.equal(civilAirPassage(record.flight,3),null);
 const arrive={type:'flight',request:'private-civil-arrival-1',op:'arrive',destination:1,journey:f.id};
 assert.equal((await req(other.token,arrive)).status,409);
 assert.equal((await req(own.token,{...arrive,destination:2})).status,409);
 // A newer displayed civil date does not make an early physical arrival legal.
 clock.worldMs=f.until+100;
 clock.motionMs=f.arriveMotion-1;
 assert.equal((await req(reopen,arrive)).status,409);
 at(f.arriveMotion);clock.paused=true;clock.rate=0;
 assert.equal((await req(reopen,arrive)).status,409);
 clock.paused=false;clock.rate=1.5;
 assert.equal(flightPending(f,clock.worldMs),true);
 const wrong=db.prepare('UPDATE society_receipts SET delta=? WHERE actor=? AND request_id=?');
 wrong.run(0,own.id,cmd.request);
 assert.equal((await req(reopen,arrive)).status,409);
 wrong.run(-aircraft[0].fee,own.id,cmd.request);
 const arriveResponse=await req(reopen,arrive);assert.equal(arriveResponse.status,200);
 const finish=await arriveResponse.json();
 assert.equal(finish.me.flight,undefined);
 assert.deepEqual(finish.me.civilAirArrival,{id:f.id,generation:2,origin:0,destination:1,at:clock.worldMs,arriveMotion:clock.motionMs});
 assert.equal((await (await req(own.token,arrive)).json()).replay,true);
 assert.equal((await req(own.token,{...arrive,request:'new-attempt-arrive'})).status,409);
 assert.deepEqual(db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(own.id).map(r=>r.delta),[-45,0]);
 assert.equal(balance(own),455);
 assert.deepEqual((await (await req(old.token)).json()).me.flight,saved);
 assert.equal(balance(old),1000);
});

test('civil pilot and renderer use the server departure and arrival phase; resume does not buy again',()=>{
 const leg=flightPlan(0,1,0,{civilDualPhase:true}),controls=pilot(leg);
 assert.ok(leg.line.seconds>flightPlan(0,1,0).line.seconds*30);
 let landed=false;
 // Two long slices represent an unchanged approved automatic course, not
 // artificial advancement of the production clock.
 landed=controls.step(leg.line.seconds*.25);
 assert.equal(landed,false);
 assert.ok(controls.state.remaining>0);
 assert.ok(controls.state.speed>0&&controls.state.speed<250);
 assert.equal(controls.step(leg.line.seconds*.75+1),true);
 const text=readFileSync(new URL('../../site/city2d-transit.js',import.meta.url),'utf8');
 const flow=text.split("btn(box,'继续已确认的民用航行'")[1].split("const go=btn(box,'申请起飞'")[0];
 assert.match(flow,/civilAirPassage/);assert.match(flow,/atAirportGate\(origin.name\)/);
 assert.doesNotMatch(flow,/await flight\(|type:'flight'|op:'dispatch'/);
 assert.match(text,/start=civilTrip\?civilTrip.departMotion/);
 assert.match(text,/civilTrip\?t>=civilTrip.arriveMotion&&departureReady/);
});

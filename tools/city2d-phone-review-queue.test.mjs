import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from '../development/society/model.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {normalizeMapPoliceDesk} from '../site/city2d-pocket.js';

test('formal phone: a real same-city on-duty police employee accepts one assigned review with no field dispatch',async()=>{
 const base=1700000000000,env=sandbox();
 const clock={worldMs:base,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(base),[caller,officer,outsider,cityTwo,noLocation,coworker]=await Promise.all(Array.from({length:6},()=>guest(env.db)));
 try{
  for(const u of [caller,officer,outsider,cityTwo,noLocation,coworker])act(s,u.id,{type:'shop',firm:6,price:18});
  // A seeded formal employment fixture; clock, presence, shift start, calls,
  // case projection and review all use the actual isolated Worker APIs.
  for(const [u,firm] of [[officer,1],[cityTwo,13],[coworker,1]]){
   Object.assign(s.people[u.id],{firm,role:0});s.firms[firm].staff.push(u.id)
  }
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const owner=world63OwnerEntry({}),origin='https://xile-map-review.invalid',path='/api/world/world63/society';
  const request=(u,a,tail='')=>owner.fetch(new Request(origin+path+tail,{
   method:a?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
    Cookie:'__Host-xile_session='+u.token},...(a?{body:JSON.stringify(a)}:{})
  }),env);
  const here=(u,room,x,y)=>request(u,{room,x,y},'/presence');
  const desk=async u=>{const r=await request(u,null,'?feed=police');assert.equal(r.status,200);return r.json()};
  const command=(u,type,op,fields={})=>request(u,{type,op,request:crypto.randomUUID(),...fields});
  const position=[7893670,8352920]; // actual city 0 杏花新城 public street
  const currentAcct=u=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(u.id).deposit;
  const moneyBefore=[currentAcct(caller),currentAcct(officer)];
  assert.equal((await here(caller,'street',...position)).status,200);
  assert.equal((await command(caller,'legal','call',{kind:'hazard'})).status,200);
  assert.equal((await command(noLocation,'legal','call',{kind:'help'})).status,200);
  assert.equal((await desk(caller)).call.status,'awaiting-review');
  assert.equal((await desk(outsider)).reviewQueue,undefined);
  assert.equal((await here(officer,'district-0-1:1',420,250)).status,200);
  assert.equal((await desk(officer)).reviewQueue,undefined,'live presence alone is not a duty');
  assert.equal((await command(officer,'start','now')).status,200);
  const feed=await desk(officer),queue=feed.reviewQueue;
  assert.equal(queue.length,1);
  assert.deepEqual(queue[0],{number:1,at:base,reason:'现场险情'});
  assert.deepEqual(normalizeMapPoliceDesk(feed).queue,queue);
  const n=queue[0].number;
  assert.equal((await here(outsider,'district-0-1:1',420,250)).status,200);
  assert.equal((await command(outsider,'legal','reviewCall',{number:n})).status,409);
  assert.equal((await here(cityTwo,'district-1-1:1',420,250)).status,200);
  assert.equal((await command(cityTwo,'start','now')).status,200);
  assert.deepEqual((await desk(cityTwo)).reviewQueue,[]);
  assert.equal((await command(cityTwo,'legal','reviewCall',{number:n})).status,409);
  assert.equal((await here(officer,'street',...position)).status,200);
  assert.equal((await command(officer,'legal','reviewCall',{number:n})).status,409);
  assert.equal((await desk(caller)).call.status,'awaiting-review');
  assert.equal((await here(officer,'district-0-1:1',420,250)).status,200);
  const review={type:'legal',op:'reviewCall',number:n,request:crypto.randomUUID()};
  assert.equal((await request(officer,review)).status,200);
  const answer=(await desk(caller)).call;
  assert.deepEqual(answer,{at:base,reason:'现场险情',status:'review-assigned',locationAttached:true,assignedAt:base});
  assert.deepEqual(normalizeMapPoliceDesk(await desk(caller)).call,answer);
  assert.equal((await desk(outsider)).call,undefined);
  assert.equal((await request(caller).then(r=>r.json())).me.policeCall,undefined,'raw staff identity is not in the full player view');
  assert.equal((await desk(noLocation)).call.status,'awaiting-review');
  assert.deepEqual((await desk(officer)).reviewQueue,[{...queue[0],mine:true}]);
  assert.equal((await here(coworker,'district-0-1:1',420,250)).status,200);
  assert.equal((await command(coworker,'start','now')).status,200);
  assert.deepEqual((await desk(coworker)).reviewQueue,[]);
  assert.equal((await command(coworker,'legal','finishCallReview',{number:n})).status,409);
  assert.equal((await command(outsider,'legal','finishCallReview',{number:n})).status,409);
  assert.equal((await request(officer,review).then(r=>r.json())).replay,true);
  assert.equal((await command(officer,'legal','reviewCall',{number:n})).status,409);
  const {state}=await readState(env.XILE_DB);
  for(const u of [caller,officer,outsider,cityTwo,noLocation,coworker])assert.equal(state.people[u.id].armory?.case??null,null,'no fake field case');
  assert.deepEqual(state.trafficOrders??[],[]);
  assert.deepEqual([currentAcct(caller),currentAcct(officer)],moneyBefore);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE request_id=?').get(review.request).n,1);
  assert.equal(env.db.prepare('SELECT delta FROM society_receipts WHERE request_id=?').get(review.request).delta,0);
  env.db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(officer.id);
  assert.equal((await desk(caller)).call.status,'awaiting-review','no active officer evidence: caller does not see assigned');
  clock.worldMs+=180000;clock.motionMs+=120000;
  assert.equal((await here(officer,'district-0-1:1',420,250)).status,200);
  assert.equal((await desk(caller)).call.status,'awaiting-review','review lease has elapsed');
  assert.equal((await desk(officer)).reviewQueue[0].reason,'现场险情');
  assert.equal((await command(officer,'legal','finishCallReview',{number:n})).status,409,'cannot finish expired assignment');
  assert.equal((await command(officer,'legal','reviewCall',{number:n})).status,200);
  assert.equal((await here(officer,'street',...position)).status,200);
  assert.equal((await command(officer,'legal','finishCallReview',{number:n})).status,409,'left the station');
  assert.equal((await here(officer,'district-0-1:1',420,250)).status,200);
  const finish={type:'legal',op:'finishCallReview',number:n,request:crypto.randomUUID()};
  assert.equal((await request(officer,finish)).status,200);
  assert.equal((await request(officer,finish).then(r=>r.json())).replay,true);
  assert.equal((await command(officer,'legal','finishCallReview',{number:n})).status,409,'cannot finish twice');
  env.db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(officer.id);
  const completed=(await desk(caller)).call;
  assert.deepEqual(completed,{at:base,reason:'现场险情',status:'review-completed',locationAttached:true,completedAt:clock.worldMs});
  assert.deepEqual(normalizeMapPoliceDesk(await desk(caller)).call,completed);
  assert.equal((await desk(coworker)).call,undefined);
  assert.equal(env.db.prepare('SELECT delta FROM society_receipts WHERE request_id=?').get(finish.request).delta,0);
  assert.deepEqual([currentAcct(caller),currentAcct(officer)],moneyBefore);
  const after=(await readState(env.XILE_DB)).state;
  assert.deepEqual(after.trafficOrders??[],[]);
  assert.equal(after.people[caller.id].armory?.case??null,null);
 }finally{env.db.close()}
});

test('UI fails closed for an unproved review or any claim of field dispatch',()=>{
 const base={paused:false,atScene:true,revision:0,call:{at:200,reason:'现场险情',locationAttached:true}};
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,status:'review-assigned'}}),null);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,status:'on-the-way',assignedAt:200}}),null);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,status:'review-completed'}}),null);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,status:'review-completed',completedAt:199}}),null);
 assert.equal(normalizeMapPoliceDesk({...base,call:{...base.call,status:'review-assigned',assignedAt:199}}),null);
});

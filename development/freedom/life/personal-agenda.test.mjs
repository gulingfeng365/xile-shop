import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {connections} from '../../../site/city2d-hubs.js';

test('One agenda shows real commitments, respects a frozen clock and does not act or share by itself',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 let worldMs=3600000,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,paused,rate:paused?0:50});
 const owner=await guest(env.db),observer=await guest(env.db);
 const send=(who,body,path='')=>worker.fetch(new Request('http://127.0.0.1/api/world/society'+path,{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const r=await send(...args);assert.equal(r.status,200,await r.clone().text());return r.json()};
 await ok(owner,{room:'street',x:160,y:200},'/presence');
 const resident='ginkgo-0';
 for(const index of [0,3]){
  await ok(owner,{type:'outing',op:'topic',resident,index,request:'agenda-topic-'+index});
  worldMs+=250000;
 }
 const agreed=await ok(owner,{type:'outing',op:'topic',resident,index:4,request:'agenda-book-private'});
 const at=agreed.reunions.entries[0].at;
 const line=connections.find(q=>q.mode==='高铁');
 const trip=await ok(owner,{type:'railLife',op:'board',line:line.name,from:line.path[0],to:line.path[1],request:'agenda-board'});
 assert.equal(trip.agenda.total,2);
 assert.deepEqual(trip.agenda.entries.map(x=>x.kind),['reunion','train']);
 assert.equal(trip.agenda.entries[0].state,'未到约见时间');
 assert.deepEqual((await ok(observer)).agenda,{entries:[],total:0});
 worldMs=at;paused=true;
 const frozen=await ok(owner);
 assert.equal(frozen.agenda.entries[0].state,'未到约见时间');
 assert.equal(frozen.reunions.total,1);
 const cancel={type:'outing',op:'cancelReunion',resident,at,request:'agenda-cancel-private'};
 assert.equal((await send(owner,cancel)).status,409);
 paused=false;
 assert.equal((await ok(owner)).agenda.entries[0].state,'可以赴约');
 const changed=await ok(owner,cancel);
 assert.deepEqual(changed.agenda.entries.map(x=>x.kind),['train']);
 const arrives=trip.me.railJourney.until;
 worldMs=arrives;
 assert.equal((await ok(owner)).agenda.entries[0].state,'已到站，待确认');
 await ok(owner,{type:'railLife',op:'arrive',line:line.name,request:'agenda-arrive'});
 const done=await ok(owner);
 assert.deepEqual(done.agenda,{entries:[],total:0});
 assert.equal(done.account.deposit,trip.account.deposit);
 assert.equal(done.me.railHistory.length,1);
});

test('today’s only genuine part-time commitment is shown and invalid place or previous day is not substituted',async()=>{
 const {personalAgenda}=await import('../../society/agenda.mjs');
 const {localDay}=await import('../../../site/city2d-leisure.js');
 const now=3600000,gig={day:localDay(now),city:0,ready:now+300000};
 const only=(g)=>personalAgenda({now},{daily:{gig:g}},{entries:[],total:0});
 assert.deepEqual(only(gig),{entries:[{kind:'gig',label:'喜乐城的兼职委托',at:gig.ready,state:'尚未到交付时间'}],total:1});
 assert.deepEqual(only({...gig,day:gig.day-1}),{entries:[],total:0});
 assert.deepEqual(only({...gig,city:'constructor'}),{entries:[],total:0});
});

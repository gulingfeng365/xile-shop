import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {remember,recall} from './mind.mjs';

const event={version:1,sourceRevision:7,eventId:'walk_01',worldMs:50,visibility:'private',
 personId:'civic-0',peerId:'person-a',scene:'street',
 meaning:{id:'walk_01',state:'clear',intent:'offer',subject:'一起散步',condition:''}};
async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:50,rate:50,paused:false});
 const {id:uid}=await guest(env.db);
 await processWorld(env,uid,{type:'introduce',resident:0,request:'hello_01'});
 const context={uid,viewer:{actorId:'actor-a',personId:'person-a',controller:'human',pending:false},
 npc:{personId:'civic-0',actorId:'actor-npc',controller:'npc',pending:false},
 clock:{worldMs:50,rate:50,paused:false,revision:1},db:env.XILE_DB};
 return {context,env}
}
test('Private walk → next-day phone recall; concurrent duplicate has one receipt',async t=>{
 const {context:c,env}=await setup(t);
 const [a,b]=await Promise.all([remember(c,event),remember(c,event)]);
 assert.deepEqual(a,b);assert.equal(a.relation,1);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE request_id LIKE 'mind:%'").get().n,1);
 assert.ok(!env.db.prepare("SELECT command FROM society_receipts WHERE request_id LIKE 'mind:%'").get().command.includes('一起散步'));
 const next={...c,clock:{...c.clock,worldMs:86400050,revision:2}};
 assert.deepEqual(await recall(next),a);
 const reply=await remember(next,{...event,eventId:'call_02',scene:'phone',worldMs:86400050,
  meaning:{...event.meaning,id:'call_02',intent:'request',condition:'如果有空'}});
 assert.equal(reply.relation,1);assert.equal(reply.intent,'clarify');
 assert.deepEqual(await remember(next,event),a);
 assert.deepEqual(await recall(next),reply);
 t.diagnostic(JSON.stringify([a,reply]));
});
test('No cross-person, cross-account, unverified or stale write',async t=>{
 const {context:c,env}=await setup(t);
 await remember(c,event);
 const peer={...c,viewer:{...c.viewer,personId:'person-b'}};
 assert.equal(await recall(peer),null);
 assert.equal(await recall({...c,uid:(await guest(env.db)).id}),null);
 await assert.rejects(remember(peer,event));
 for(const patch of [{eventId:'bad'},{version:0},{visibility:'public'},{sourceRevision:0},{worldMs:51},{personId:'civic-2'},
 {meaning:{...event.meaning,grant:1}},{meaning:{...event.meaning,subject:'另一种'}}])
  await assert.rejects(remember(c,{...event,...patch}));
 for(const patch of [{paused:true},{revision:null},{rate:1},{worldMs:49}])
  await assert.rejects(remember({...c,clock:{...c.clock,...patch}},event));
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE request_id LIKE 'mind:%'").get().n,1);
});

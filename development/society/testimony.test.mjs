import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,advance,create,view} from './model.mjs';
import {market,seconds} from '../../site/city2d-armory.js';
import {judgment} from './testimony.mjs';

const spot={...market,alias:'public'};
function voluntary(){
 const s=create(3600000);
 const peers=['first','second','third','first','subject'].map(actor=>({...spot,actor}));
 peers.push({...spot,actor:'far',x:spot.x+210});
 const perform=(op,fields={})=>act(s,'subject',{type:'armory',op,...fields},null,spot,peers);
 perform('contact');
 perform('illicitBuy',{goods:'a',quality:1});
 const file=s.people.subject.armory.case;
 advance(s,file.arrival+4*seconds);
 perform('surrender');
 return s;
}
test('Invitations are private, optional, expire at sentencing and cannot be replayed',()=>{
 const s=voluntary(),file=s.people.subject.armory.case;
 const respond=(id,confirm)=>act(s,id,{type:'legal',op:'testify',number:file.docket,confirm});
 assert.equal(s.courtCalls.length,3);
 assert.deepEqual(view(s,'first').invitations,[{number:file.docket,until:file.hearing}]);
 for(const id of ['subject','far','stranger']){
  assert.deepEqual(view(s,id).invitations,[]);
  assert.throws(()=>respond(id,true),id==='subject'?/拘留/:/邀请/);
 }
 assert.throws(()=>respond('first','yes'),/是否作证/);
 respond('first',false);
 assert.equal(file.testimony.players,0);
 assert.throws(()=>respond('first',true),/邀请/);
 respond('second',true);
 assert.equal(file.testimony.players,1);
 assert.throws(()=>respond('second',true),/邀请/);
 advance(s,file.hearing);
 assert.deepEqual(view(s,'third').invitations,[]);
 assert.throws(()=>respond('third',true),/邀请/);
 assert.equal(file.judgment.term,42);
 assert.deepEqual(s.people.subject.armory.records[0].judgment,file.judgment);
});
test('NPC and human testimony corroborate the same fact only once',()=>{
 const c={offences:[],testimony:{players:0,locals:[{willing:false}]}};
 assert.equal(judgment(c,{}).term,41);
 c.testimony.locals[0].willing=true;
 assert.equal(judgment(c,{}).term,36);
 c.testimony.players=3;
 assert.equal(judgment(c,{}).term,36);
 c.escapeAttempts=1;
 assert.equal(judgment(c,{}).term,41);
});
test('NPC defendant can cooperate and cannot testify for themselves',async()=>{
 const s=create(3600000);
 const npc=s.npcs[32];
 npc.trust=90;
 act(s,'buyer',{type:'armory',op:'contact'},null,spot);
 for(let i=0;i<3;i++)act(s,'buyer',{type:'armory',op:'illicitBuy',goods:'a',quality:0},null,spot);
 const event=s.legalEvents.at(-1);
 act(s,'neighbor',{type:'legal',op:'report',number:event.number},null,spot);
 const {sandbox,guest}=await import('./preview.mjs');
 const {processWorld}=await import('./worker.mjs');
 const {presence}=await import('./presence.mjs');
 const {readState}=await import('./storage.mjs');
 const env=sandbox(),visitor=await guest(env.db);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 let now=s.now+10*seconds;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 await presence(env.XILE_DB,visitor.id,event,Date.now(),now);
 const data=await processWorld(env,visitor.id);
 const file=(await readState(env.XILE_DB)).state.npcs[32].armory.case;
 assert.equal(file.legalStatement,true);
 assert.equal(file.stage,'criminalHold');
 assert.equal(data.invitations[0].number,file.docket);
 const command={type:'legal',op:'testify',number:file.docket,confirm:true,request:crypto.randomUUID()};
 await processWorld(env,visitor.id,command);
 assert.equal((await processWorld(env,visitor.id,command)).replay,true);
 assert.ok(!file.testimony.locals.some(n=>n.name===npc.name));
 now=file.hearing;
 await processWorld(env,visitor.id);
 const verdict=(await readState(env.XILE_DB)).state.npcs[32].armory.case;
 assert.equal(verdict.testimony.players,1);
 assert.ok(verdict.judgment.factors.some(([label])=>label==='本人陈述'));
 env.db.close();
});

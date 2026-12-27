import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {communityRequestAuthority as authority,communityRequestView as show,planCommunityRequest,createCommunityRequestAction}
 from './world63-g10-community-request.mjs';

const START=1_800_000_000_000,world=50_000;
const clock=(delta=0,extra={})=>({verified:true,epochId:'test-epoch',epochAt:0,worldMs:world+delta,realMs:START+delta,paused:false,...extra});
function party(key,x,{room='street',generation=1,kind='player',at=START,record={},presence={}}={}){
 const id={actorKey:'private-user-'+key,cid:'private-cid-'+key,generation};
 return {...id,kind,verified:true,record:{cid:id.cid,generation,health:100,...record},
  presence:{...id,verified:true,vehicle:false,room,x,y:250,observedRealMs:at,...presence}};
}
const player=()=>party('A',100);
const resident=()=>party('B',145,{kind:'npc'});
const proof=(actor,peer,command,clock)=>({verified:true,actorKey:actor.actorKey,cid:actor.cid,generation:actor.generation,actorKind:actor.kind,
 peerActorKey:peer.actorKey,peerCid:peer.cid,peerGeneration:peer.generation,peerKind:peer.kind,
 source:actor.kind==='npc'?'npc-routine':'game-session',epochId:clock.epochId,epochAt:clock.epochAt,
 op:command.op,request:command.request,kind:command.kind,offer:command.offer,observedRealMs:clock.realMs});
const plan=(a,q)=>planCommunityRequest(a,{...q,actor:{...q.actor,decision:proof(q.actor,q.peer,q.command,q.clock)}});
const args=(count=10,current=clock())=>({actor:player(),peer:resident(),clock:current,
 command:{op:'offer',request:'op-ref-'+count,kind:'deescalate'},newOffer:'opaque-ticket-'+count});
const offer=(option=args())=>{
 const result=plan(authority,option);
 assert.equal(result.code,'offered');
 return result.next;
};
const decide=(prior,op,actor,peer,request='action-ref-'+op,current=clock(200))=>
 plan(authority,{prior,actor,peer,clock:current,command:{op,request,offer:prior.offer}});
const assertNone=(result,expected)=>assert.deepEqual(result,{ok:false,code:expected,changed:false});
const readonly=(value,v)=>assert.deepEqual(value,v);

test('offers use a separate opaque server key; they expose neither personal data nor the private action request',()=>{
 const ctx=args(),before=structuredClone(ctx),v=plan(authority,ctx);
 assert.equal(v.ok,true);
 assert.equal(v.view.offer,'opaque-ticket-10');
 assert.notEqual(v.view.offer,ctx.command.request);
 assert.deepEqual(Object.keys(v.view),['offer','kind','stage','direction','ownConfirmed','counterpartConfirmed','availableActions']);
 assert.deepEqual(v.view.availableActions,['withdraw']);
 const receive=show(authority,v.next,ctx.peer,ctx.clock);
 assert.equal(receive.direction,'incoming');assert.deepEqual(receive.availableActions,['accept','decline']);
 assert.equal(show(authority,v.next,party('C',110),ctx.clock),null);
 assert.equal(show(null,v.next,ctx.actor,ctx.clock),null);
 assert.doesNotMatch(JSON.stringify(v)+JSON.stringify(receive),/private-|op-ref-|receipt|"room"|"x"|"y"/);
 assert.deepEqual(ctx,before);
});

test('a concrete NPC and a human follow the same explicit accept and two-confirmation flow, including refresh',()=>{
 const initial=offer();
 assertNone(decide(initial,'accept',player(),resident()),'decision-not-available');
 const yes=decide(JSON.parse(JSON.stringify(initial)),'accept',resident(),player());
 assert.equal(yes.next.stage,'active');
 const aa=decide(yes.next,'confirm',player(),resident(),'finish-A-001',clock(300));
 assert.equal(aa.next.stage,'active');assert.deepEqual(aa.next.confirmed,{from:true,to:false});
 const r=decide(aa.next,'confirm',player(),resident(),'finish-A-002',clock(301));
 assert.equal(r.changed,false);assert.equal(r.code,'already-confirmed');
 const bb=decide(JSON.parse(JSON.stringify(aa.next)),'confirm',resident(),player(),'finish-B-001',clock(340));
 assert.equal(bb.code,'completed');assert.equal(bb.next.revision,4);
 assert.deepEqual(show(authority,bb.next,player(),clock(350)).availableActions,[]);
 assert.equal(show(authority,bb.next,resident(),clock(350)).counterpartConfirmed,true);
 assertNone(decide(bb.next,'stop',resident(),player(),'stop-late-01',clock(360)),'offer-closed');
});

test('walk-in range is inclusive and floor-bound; movement, stale samples, future samples and unverified peers fail closed',()=>{
 const q=args();
 const bad=[
  {...resident(),verified:false},
  party('B',255+1),party('B',145,{room:'district-0-1:1'}),
  party('B',145,{at:START-3501}),party('B',145,{at:START+1}),
  party('B',145,{presence:{vehicle:true}}),
  party('B',145,{presence:{cid:'different-cid'}})
 ];
 for(const peer of bad){
  const v=plan(authority,{...q,peer});
  assert.equal(v.changed,false);
  assert.ok(['identities-unverified','walking-peer-required'].includes(v.code));
 }
 const inRange=plan(authority,{...q,peer:party('B',255,{at:START-3500})});
 assert.equal(inRange.ok,true);
 const differentFloor={...q,actor:party('A',100,{room:'district-0-1:1'}),peer:party('B',145,{room:'district-0-1:2'})};
 assertNone(plan(authority,differentFloor),'walking-peer-required');
 const opened=offer(q);
 assertNone(decide(opened,'accept',party('B',145,{room:'district-0-1:2',kind:'npc'}),player()),'walking-peer-required');
});

test('identity, generation, epoch, clocks and strict inputs never come from the command',()=>{
 const q=args(),prev=offer(q);
 assertNone(plan(null,q),'authority-required');
 assertNone(plan(authority,{...q,peer:player()}),'identities-unverified');
 assertNone(plan(authority,{...q,peer:{...q.peer,cid:q.actor.cid,record:{...q.peer.record,cid:q.actor.cid}}}),'identities-unverified');
 assertNone(plan(authority,{...q,clock:{...q.clock,verified:false}}),'clock-unverified');
 assertNone(plan(authority,{...q,clock:{...q.clock,paused:true}}),'clock-paused');
 assertNone(plan(authority,{...q,command:{...q.command,peer:q.peer.cid}}),'command-invalid');
 assertNone(plan(authority,{...q,newOffer:q.command.request}),'offer-key-unverified');
 const changed=party('B',145,{generation:2});
 assertNone(decide(prev,'accept',changed,player()),'scope-changed');
 assert.equal(show(authority,prev,changed,clock(200)),null);
 assertNone(decide(prev,'accept',resident(),player(),'next-epoch',clock(200,{epochId:'other-epoch'})),'scope-changed');
 assertNone(decide(prev,'accept',resident(),player(),'clock-regressed',clock(200,{worldMs:world-1})),'scope-changed');
 assert.equal(show(authority,prev,player(),clock(-1)),null);
});

test('a reply requires the same participant decision, not merely a nearby NPC or observed citizen',()=>{
 const once=offer(),a=resident(),command={op:'accept',offer:once.offer,request:'npc-answer-10'},now=clock(300);
 const q={prior:once,actor:a,peer:player(),clock:now,command};
 assertNone(planCommunityRequest(authority,q),'decision-unverified');
 assertNone(planCommunityRequest(authority,{...q,actor:{...a,decision:{...proof(a,q.peer,command,now),source:'game-session'}}}),'decision-unverified');
 assertNone(planCommunityRequest(authority,{...q,actor:{...a,decision:{...proof(a,q.peer,command,now),offer:'other-offer-1'}}}),'decision-unverified');
 assertNone(planCommunityRequest(authority,{...q,actor:{...a,decision:{...proof(a,q.peer,command,now),observedRealMs:now.realMs-5001}}}),'decision-unverified');
 assert.equal(plan(authority,q).next.stage,'active');
 const corrupt={...once,stage:'active'};
 assert.equal(show(authority,corrupt,a,now),null);
 assertNone(plan(authority,{...q,prior:corrupt}),'prior-invalid');
});
test('pending expiration uses server real time, not a fixed world-rate multiplier; paused status is read-only',()=>{
 const opened=offer(),relogin=clock(44_999,{worldMs:world+4_500_000});
 assert.equal(show(authority,opened,resident(),relogin).stage,'pending');
 assert.equal(show(authority,opened,resident(),clock(45_000)).stage,'expired');
 assert.equal(show(authority,opened,resident(),clock(200,{paused:true})).stage,'pending');
 assert.deepEqual(show(authority,opened,resident(),clock(200,{paused:true})).availableActions,[]);
 assertNone(decide(opened,'accept',resident(),player(),'after-expiry',clock(45_000)),'offer-expired');
 assertNone(decide(opened,'decline',resident(),player(),'pause-decline',clock(200,{paused:true})),'clock-paused');
 const confirmed=decide(opened,'accept',resident(),player(),'active-start',clock(300)).next;
 assert.equal(show(authority,confirmed,player(),clock(120_299)).stage,'active');
 assert.equal(show(authority,confirmed,player(),clock(120_300)).stage,'expired');
});

test('decline, withdraw and stop remain voluntary even after either participant walks away',()=>{
 const a=party('A',100,{room:'district-0-1:1'}),b=party('B',145,{room:'district-0-1:2',kind:'npc'});
 const opened=offer();
 assert.equal(decide(opened,'decline',b,a).next.stage,'declined');
 assert.equal(decide(opened,'withdraw',a,b).next.stage,'withdrawn');
 assertNone(decide(opened,'withdraw',b,a),'decision-not-available');
 const active=decide(opened,'accept',resident(),player()).next;
 assert.equal(decide(active,'stop',a,b,'voluntary-stop',clock(300)).next.stage,'stopped');
});

test('an identical actor request never emits a second state write, and a reused id with another intent fails',()=>{
 const q=args(),first=offer(q);
 const again=plan(authority,{...q,prior:first,clock:clock(100)});
 assert.equal(again.changed,false);assert.equal(again.code,'already-recorded');
 assertNone(plan(authority,{...q,prior:first,command:{...q.command,kind:'accompany'}}),'request-conflict');
 const decision=decide(first,'accept',resident(),player(),'exact-accept-1');
 const retry=decide(decision.next,'accept',resident(),player(),'exact-accept-1',clock(100_000));
 assert.equal(retry.changed,false);assert.equal(retry.code,'already-recorded');
 const altered=decide(decision.next,'decline',resident(),player(),'exact-accept-1',clock(500));
 assertNone(altered,'request-conflict');
});

test('one pending offer is enforced; closed or expired allows a different server ticket, not an old callback',()=>{
 const prior=offer(),c=args(11,clock(300));
 assertNone(plan(authority,{...c,prior}),'request-open');
 const closed=decide(prior,'decline',resident(),player(),'decline-old-1').next;
 const reopened=plan(authority,{...c,prior:closed});
 assert.equal(reopened.changed,true);assert.equal(reopened.expectedOffer,closed.offer);
 assert.equal(reopened.expectedRevision,closed.revision);
 assert.notEqual(reopened.next.offer,closed.offer);
 const stale=plan(authority,{actor:resident(),peer:player(),clock:clock(500),prior:reopened.next,
  command:{op:'accept',offer:closed.offer,request:'old-button-11'}});
 assertNone(stale,'offer-unavailable');
 const expired=plan(authority,{...c,prior,clock:clock(45_000),
  actor:party('A',100,{at:START+45_000}),peer:party('B',145,{at:START+45_000,kind:'npc'})});
 assert.equal(expired.changed,true);
});

test('incapacitation, transit and custody block physical steps but do not mutate the surrounding game',()=>{
 const active=decide(offer(),'accept',resident(),player()).next;
 const blocks=[{knockedOutUntil:world+1000},{lifeStatus:'incapacitated'},{health:0},{tram:{}},
  {armory:{case:{stage:'custody'}}},{incident:{stage:'dead'}},{deceased:true}];
 for(const record of blocks){
  const a=party('A',100,{record:{...record,energy:90,bag:[3],balance:15,shield:30,formalCase:{status:'open'}}});
  const b=resident(),before=structuredClone({a,b});
  assertNone(decide(active,'confirm',a,b),'walking-peer-required');
  readonly({a,b},before);
 }
 const a=party('A',100,{record:{energy:90,bag:[3],balance:15,shield:30,formalCase:{status:'open'}}});
 const b=resident(),snapshot=structuredClone({a,b,active});
 assert.equal(decide(active,'confirm',a,b).ok,true);
 readonly({a,b,active},snapshot);
});

test('a transaction fixture refuses a stale revision after refresh and preserves the real world tables',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  // Isolated fixture only. The implementation provides no new schema.
  db.exec('CREATE TABLE draft (slot INTEGER PRIMARY KEY, offer TEXT NOT NULL, rev INTEGER NOT NULL, payload TEXT NOT NULL); CREATE TABLE host_snapshot (k TEXT, value TEXT);');
  db.prepare('INSERT INTO host_snapshot VALUES (?, ?)').run('funds','unused sentinel');
  db.prepare('INSERT INTO host_snapshot VALUES (?, ?)').run('formal-cases','unused sentinel');
  const save=r=>r.expectedRevision===null?
   Number(db.prepare('INSERT OR IGNORE INTO draft VALUES (1,?,?,?)').run(r.next.offer,r.next.revision,JSON.stringify(r.next)).changes):
   Number(db.prepare('UPDATE draft SET offer=?, rev=?, payload=? WHERE slot=1 AND offer=? AND rev=?')
    .run(r.next.offer,r.next.revision,JSON.stringify(r.next),r.expectedOffer,r.expectedRevision).changes);
  const read=()=>JSON.parse(db.prepare('SELECT payload FROM draft WHERE slot=1').get().payload);
  const started=plan(authority,args());
  assert.equal(save(started),1);
  assert.equal(save(started),0);
  const first=read(),cached=read();
  const accept=decide(first,'accept',resident(),player(),'real-accept-1');
  const withdraw=decide(cached,'withdraw',player(),resident(),'stale-withdraw');
  assert.equal(save(accept),1);assert.equal(save(withdraw),0);
  assert.equal(read().stage,'active');
  const repeat=decide(read(),'accept',resident(),player(),'real-accept-1');
  assert.equal(repeat.changed,false);
  assert.equal(read().receipts.length,2);
  assert.equal(db.prepare('SELECT count(*) AS n FROM host_snapshot').get().n,2);
  assert.equal(db.prepare("SELECT value FROM host_snapshot WHERE k='funds'").get().value,'unused sentinel');
  assert.equal(db.prepare("SELECT value FROM host_snapshot WHERE k='formal-cases'").get().value,'unused sentinel');
 }finally{db.close()}
});

test('actual server adapter applies existing-receipt CAS in a local database; late or unknown ack never auto-retries',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE draft (slot INTEGER PRIMARY KEY, offer TEXT NOT NULL, rev INTEGER NOT NULL, payload TEXT NOT NULL); CREATE TABLE receipt (req TEXT PRIMARY KEY);');
  const own=player(),counterpart=resident();
  let now=clock(),mode='ack',writes=0;
  const initial={op:'offer',request:'server-issue-001',kind:'accompany'},join={op:'accept',request:'server-accept-1',offer:'server-ticket-1'};
  const load=async(session,command)=>{
   if(!['a','b'].includes(session))return null;
   const raw=db.prepare('SELECT payload FROM draft WHERE slot=1').get();
   const owner=session==='a'?own:counterpart,peer=owner===own?counterpart:own;
   return {actor:{...owner,decision:proof(owner,peer,command,now)},peer,prior:raw?JSON.parse(raw.payload):null,
    clock:now,newOffer:'server-ticket-1',fence:'local-fixture-head'};
  };
  const commit=async r=>{
   writes++;
   assert.equal(r.fence,'local-fixture-head');
   db.exec('BEGIN');
   try{
    const ok=r.expectedRevision===null?
     db.prepare('INSERT OR IGNORE INTO draft VALUES (1,?,?,?)').run(r.next.offer,r.next.revision,JSON.stringify(r.next)):
     db.prepare('UPDATE draft SET offer=?,rev=?,payload=? WHERE slot=1 AND offer=? AND rev=?')
      .run(r.next.offer,r.next.revision,JSON.stringify(r.next),r.expectedOffer,r.expectedRevision);
    if(!ok.changes){db.exec('ROLLBACK');return {status:'changed'}}
    db.prepare('INSERT INTO receipt VALUES (?)').run(r.request);
    db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e}
   if(mode==='drop')throw Error('fixture lost ack after durable commit');
   return {status:'committed',offer:r.next.offer,revision:r.next.revision};
  };
  const run=createCommunityRequestAction({load,commit});
  assertNone(await run(authority,'stranger',initial),'context-unavailable');
  assert.equal(writes,0);
  const offered=await run(authority,'a',initial);
  assert.equal(offered.view.stage,'pending');
  assert.doesNotMatch(JSON.stringify(offered),/private-|fence|server-issue-/);
  now=clock(250);mode='drop';
  assertNone(await run(authority,'b',join),'write-outcome-unconfirmed');
  assert.equal(writes,2);
  assert.equal((await run(authority,'b',join)).view.stage,'active');
  assert.equal(writes,2);
  assert.equal(db.prepare('SELECT count(*) AS n FROM receipt').get().n,2);
 }finally{db.close()}
});

test('explicit independent NPC→NPC, NPC→player and player→NPC proofs bind exact counterpart; no provisional hint is authorization',()=>{
 const npcA=party('N1',125,{kind:'npc'}),npcB=party('N2',145,{kind:'npc'}),human=player();
 const pairs=[[npcA,npcB],[npcA,human],[human,npcB]];
 for(let i=0;i<pairs.length;i++){
  const [from,to]=pairs[i],q={actor:from,peer:to,clock:clock(),command:{op:'offer',request:'direction-req-'+i,kind:'accompany'},newOffer:'direction-offer-'+i};
  const hint={candidateDecision:'offer',candidateOnly:true,decisionVerified:false,canCommit:false};
  assertNone(planCommunityRequest(authority,{...q,actor:{...from,decision:hint}}),'decision-unverified');
  const intended={...from,decision:proof(from,to,q.command,q.clock)},other=party('other-'+i,140,{kind:to.kind});
  assertNone(planCommunityRequest(authority,{...q,actor:intended,peer:other}),'decision-unverified');
  assertNone(planCommunityRequest(authority,{...q,actor:intended,peer:{...to,kind:to.kind==='npc'?'player':'npc'}}),'decision-unverified');
  const issued=plan(authority,q);assert.equal(issued.code,'offered');
  const pending=JSON.parse(JSON.stringify(issued.next));
  const refused=decide(pending,'decline',to,from,'direction-refused-'+i);assert.equal(refused.next.stage,'declined');
  assertNone(decide(refused.next,'accept',to,from,'late-direction-'+i),'offer-closed');
  const opened=decide(pending,'accept',to,from,'direction-accepted-'+i).next;
  const replay=decide(opened,'accept',to,from,'direction-accepted-'+i,clock(250));
  assert.equal(replay.changed,false);assert.equal(replay.code,'already-recorded');
  assertNone(decide(opened,'decline',to,from,'direction-accepted-'+i,clock(251)),'request-conflict');
  const first=decide(opened,'confirm',from,to,'direction-first-'+i,clock(300)).next;
  assert.deepEqual(first.confirmed,{from:true,to:false});
  assert.equal(decide(first,'confirm',to,from,'direction-final-'+i,clock(400)).next.stage,'completed');
  assertNone(decide(pending,'accept',to,from,'expiring-reply-'+i,clock(45000)),'offer-expired');
  const replacement={...to,generation:2,record:{...to.record,generation:2},presence:{...to.presence,generation:2}};
  assertNone(decide(pending,'accept',replacement,from,'replaced-reply-'+i),'scope-changed');
  assert.equal(show(authority,pending,{...to,kind:to.kind==='npc'?'player':'npc'},clock(300)),null);
 }
});

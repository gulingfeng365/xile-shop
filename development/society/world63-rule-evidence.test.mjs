import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,view} from './model.mjs';
import {observeCase,openCaseRule,publicCases} from './statutes.mjs';
import {progressReports} from './legal.mjs';
import {freshArmory} from './armory-law.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {guest,sandbox} from './preview.mjs';
import {writeState,readState} from './storage.mjs';

const base=1700000000000;
const spot={room:'street',x:10000,y:300};
const accusedSpot={...spot,alias:'other-scene-alias'};
const mine={...spot,alias:'reporter-scene-alias'};
const detail='虚构物品归属纠纷';
const includesPrivate=e=>['actor','npc','target','witness','after','goods','quality','occurredAt','at','ruleRevision'].some(k=>Object.hasOwn(e,k));
const register=(s,id)=>act(s,id,{type:'shop',firm:6,price:18});
function make(){
 const s=create(base);
 for(const id of ['accused','reporter','mayor'])register(s,id);
 Object.assign(s.people.mayor,{firm:0,role:4});
 return s
}
const note=(s,id='accused',location=accusedSpot)=>observeCase(s,id,location,'theft',detail);
const rule=(s,statute,enabled)=>act(s,'mayor',{type:'legal',op:'enact',statute,enabled,revision:s.lawRevision||0});
const report=(s,number)=>act(s,'reporter',{type:'legal',op:'report',number},null,mine);

test('reported evidence retains occurrence time and law version through unrelated policy changes',()=>{
 const s=make(),number=note(s);
 const e=s.legalEvents[0];
 assert.equal(e.ruleRevision,0);
 assert.equal(e.at,base);
 s.now+=100;
 rule(s,'railSmoke',false);
 assert.equal(s.lawRevision,1);
 assert.ok(openCaseRule(s,e));
 report(s,number);
 const item=s.people.accused.armory.case.offences[0];
 assert.deepEqual(item,{at:base+100,occurredAt:base,revision:0,evidence:number,
  law:'theft',classification:'违法',label:detail});
 assert.throws(()=>report(s,number),/已受理/);
 assert.equal(s.people.accused.armory.case.offences.length,1);
});
test('repeal/re-enact never exposes an obsolete observation to adjudication, for either reporter',()=>{
 const s=make(),old=note(s),e=s.legalEvents[0];
 Object.assign(e,{witness:'model-local-witness',after:s.now});
 rule(s,'theft',false);
 const inGap=note(s);
 s.now+=500;
 rule(s,'theft',true);
 assert.equal(openCaseRule(s,e),null);
 assert.throws(()=>report(s,old),/不予受理/);
 assert.throws(()=>report(s,inGap),/没有生效条文/);
 assert.equal(progressReports(s),false);
 assert.equal(s.people.accused.armory,undefined);
 // A historical row without ruleRevision also must not silently cross a
 // statute change. A new observation is eligible for either reporter.
 delete e.ruleRevision;
 assert.equal(openCaseRule(s,e),null);
 const fresh=note(s),current=s.legalEvents.at(-1);
 Object.assign(current,{witness:'model-local-witness',after:s.now});
 assert.equal(progressReports(s),true);
 assert.equal(progressReports(s),false);
 assert.equal(s.people.accused.armory.case.offences[0].evidence,fresh);
 assert.equal(s.people.accused.armory.case.offences[0].revision,2);
 assert.equal(current.reported,'npc');
});
test('a separate matter does not falsely report success or dock reputation during custody',()=>{
 const s=make(),id=note(s);
 const e=s.legalEvents[0];
 Object.assign(e,{witness:'model-local-witness',after:s.now});
 s.people.accused.armory={...freshArmory(),case:{stage:'custody'}};
 const before=structuredClone(s.people.accused.armory);
 assert.throws(()=>report(s,id),/尚未受理/);
 assert.equal(progressReports(s),false);
 assert.deepEqual(s.people.accused.armory,before);
 assert.equal(e.reported,undefined);
 delete s.people.accused.armory.case;
 report(s,id);
 assert.equal(e.reported,'player');
 assert.equal(s.people.accused.armory.case.offences.length,1);
});
test('bulk views have no incident map; scene read only gets nearby current cues, omitting identities',()=>{
 const s=make(),near=note(s);
 Object.assign(s.legalEvents[0],{npc:7,target:'private-target',witness:'private-witness',after:base+40,goods:'private-x',quality:2});
 note(s,'accused',{...accusedSpot,x:spot.x+900});
 note(s,'accused',{...accusedSpot,room:'clinic:1'});
 note(s,'reporter',mine);
 const expired=note(s);
 s.legalEvents.find(e=>e.number===expired).until=base;
 assert.deepEqual(view(s,'reporter').legalEvents,[]);
 assert.deepEqual(publicCases(s),[]);
 assert.deepEqual(publicCases(s,{...mine,x:NaN}),[]);
 const list=publicCases(s,mine);
 assert.deepEqual(list.map(e=>e.number),[near]);
 assert.equal(list.some(includesPrivate),false);
 assert.equal(list[0].reported,false);
});
for(const dual of [false,true])test('authenticated World63 with SQLite scopes case reads and settles a report exactly once ('+(dual?'1.5x':'50x')+')',async()=>{
 const env=sandbox(),clock={worldMs:base,paused:false,rate:dual?1.5:50,
  ...(dual?{protocol:'world63-dual-phase-v1',motionMs:base/50,revision:3}:{})};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  ...(dual?{WORLD63_DUAL_PHASE:'cutover-v1'}:{}),WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const owner=world63OwnerEntry({}),url='https://world63-rule-test.invalid',path='/api/world/world63/society';
 try{
  const suspect=await guest(env.db),witness=await guest(env.db),away=await guest(env.db),unenrolled=await guest(env.db);
  const s=create(base);
  for(const p of [suspect,witness,away])register(s,p.id);
  const number=note(s,suspect.id);
  Object.assign(s.legalEvents[0],{target:'private-target',witness:'private-witness',after:base+10000});
  note(s,suspect.id,{...accusedSpot,x:spot.x+800});
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const send=(actor,route=path,body)=>owner.fetch(new Request(url+route,{
   method:body?'POST':'GET',
   headers:{Origin:url,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
    ...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  const desk=path+'?feed=police';
  assert.equal((await send(null,desk)).status,401);
  assert.equal((await (await send(unenrolled,desk)).json()).admission,'new-player');
  assert.equal((await send(witness,path+'/presence',spot)).status,200);
  await send(away,path+'/presence',{...spot,x:spot.x+1500});
  const scope=await (await send(witness,path+'/presence',spot)).json();
  assert.deepEqual(scope.legalEvents.map(e=>e.number),[number]);
  assert.equal(scope.legalEvents.some(includesPrivate),false);
  assert.deepEqual((await (await send(witness)).json()).legalEvents,[]);
  assert.deepEqual((await (await send(away,desk)).json()).reports,[]);
  const deskResponse=await send(witness,desk);
  assert.equal(deskResponse.status,200);
  assert.equal(deskResponse.headers.get('cache-control'),'private, no-store');
  const feed=await deskResponse.json();
  assert.equal(feed.atScene,true);
  assert.deepEqual(feed.reports.map(e=>e.number),[number]);
  assert.equal(feed.reports.some(includesPrivate),false);
  assert.deepEqual(feed.invitations,[]);
  assert.equal((await readState(env.XILE_DB)).version,1);
  const command={type:'legal',op:'report',number,request:'fictional-report-case-r1'};
  clock.paused=true;clock.rate=0;
  assert.equal((await send(witness,path,command)).status,409);
  assert.equal((await readState(env.XILE_DB)).version,1);
  clock.paused=false;clock.rate=dual?1.5:50;
  assert.equal((await send(witness,path,command)).status,200);
  const retry=await send(witness,path,command);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).replay,true);
  const after=await readState(env.XILE_DB);
  const file=after.state.people[suspect.id].armory.case;
  assert.equal(file.offences.length,1);
  assert.deepEqual(file.offences.map(e=>[e.evidence,e.occurredAt]),[[number,base]]);
  assert.equal(after.version,2);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(witness.id).n,1);
  const shown=await (await send(witness,desk)).json();
  assert.equal(shown.reports[0].reported,true);
 }finally{env.db.close()}
});

test('the game desk accepts an authenticated call without a pre-existing incident but cannot accuse or dispatch by caller claim',async()=>{
 const env=sandbox(),clock={worldMs:base,motionMs:base/50,paused:false,rate:1.5,
  protocol:'world63-dual-phase-v1',revision:3};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const owner=world63OwnerEntry({}),url='https://world63-call.invalid',path='/api/world/world63/society';
 try{
  const a=await guest(env.db),b=await guest(env.db);
  const s=create(base);for(const u of [a,b])register(s,u.id);
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const send=(actor,body,route=path)=>owner.fetch(new Request(url+route,{
   method:body?'POST':'GET',headers:{Origin:url,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
    ...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})},
   ...(body?{body:JSON.stringify(body)}:{})}),env);
  const desk=path+'?feed=police',cmd={type:'legal',op:'call',kind:'help',request:'in-game-help-1',
   target:b.id,location:{x:8,y:8,room:'street'}};
  assert.equal((await send(null,cmd)).status,401);
  assert.equal((await send(a,cmd)).status,200);
  const aDesk=await(await send(a,null,desk)).json();
  assert.deepEqual(aDesk.call,{at:base,reason:'请求协助',status:'awaiting-review',locationAttached:false});
  assert.equal((await(await send(b,null,desk)).json()).call,undefined);
  const replay=await (await send(a,cmd)).json();
  assert.equal(replay.replay,true);
  assert.equal((await send(a,{...cmd,request:'in-game-help-2'})).status,409);
  const current=await readState(env.XILE_DB);
  assert.equal(current.state.people[a.id].policeCall.location,null);
  assert.equal(current.state.people[b.id].armory?.case??null,null);
  assert.equal((current.state.legalEvents??[]).length,0);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=0').get(a.id).n,1);
 }finally{env.db.close()}
});

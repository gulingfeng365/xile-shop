import assert from 'node:assert/strict';
import test from 'node:test';
import {create,act,advance,view} from './model.mjs';
import {shiftMs,jobAt} from '../../site/city2d-jobs.js';
import {answerFor} from './test-applicant.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';

const start=Math.floor(1700000000000/shiftMs)*shiftMs;
function setup({owner='owner-account',chief='chief-account',officer='case-officer',execute=false}={}){
 const s=create(start),initialFirms=s.firms.length;
 const go=(id,type,fields={})=>act(s,id,{type,caseId:1,...fields});
 function appointEntry(id,firm){
  go(id,'exam',{firm,role:0,op:'begin'});
  while(s.people[id].exam)
   go(id,'exam',{firm,role:0,op:'answer',...answerFor(s.people[id].exam.question,jobAt(s.firms[firm],0).duty)});
  go(id,'apply',{firm,role:0});
 }
 appointEntry(chief,0);
 s.people[chief].xp[0]=3; // existing completed shifts in the test's starting profile
 go(chief,'apply',{firm:0,role:2});
 appointEntry(officer,1);
 go(owner,'found',{city:0,sector:6,name:'街角面包工坊'});
 go(chief,'order',{firm:initialFirms,formal:true,large:false});
 go(officer,'reply',{choice:execute?'执行':'通知老板'});
 if(execute)advance(s,start+shiftMs);
 const c=s.cases[0],firm=s.firms[initialFirms];
 const ask=()=>go(owner,'permissionReviewRequest');
 const attest=id=>go(id,'permissionReviewAttest',{reviewAt:c.permissionReview.at});
 const resolve=(id=chief,motion=execute?'standDown':'withdrawOrder',choice='accept')=>
  go(id,'permissionReviewResolve',{reviewAt:c.permissionReview.at,motion,choice});
 const see=id=>view(s,id).cases.find(x=>x.id===c.id)?.permissionReview;
 return {s,c,firm,go,ask,attest,resolve,see,owner,officer,chief,initialFirms}
}
const finances=({s,firm})=>[s.treasury,firm.cash,firm.owner];

test('the owner and an independent officer document a served order before the active issuer may withdraw it',()=>{
 const f=setup(),{s,c,go,ask,see,resolve,attest,owner,chief,officer,firm}=f;
 const before=finances(f),proof=[...c.proof];
 assert.equal(see(owner).canRequest,true);
 assert.throws(()=>go('unrelated-person','permissionReviewRequest'),/现任企业主/);
 ask();
 assert.deepEqual(finances(f),before);
 assert.equal(c.reply,'通知老板');
 assert.equal(c.withdrawn,undefined);
 assert.equal(see(owner).status,'pending');
 assert.equal(see(officer).canAttest,true);
 assert.equal(see('unrelated-person'),undefined);
 assert.throws(()=>resolve(),/先取得/);
 assert.throws(()=>attest(owner),/指定经办人/);
 attest(officer);
 assert.deepEqual(c.proof,proof);
 assert.equal(see(owner).confirmedBy,'assigned-review');
 assert.equal(see(chief).canResolve,true);
 assert.equal(JSON.stringify(see(owner)).includes(officer),false);
 assert.throws(()=>resolve(owner),/原签发人/);
 assert.throws(()=>resolve(chief,'standDown'),/可办理/);
 resolve();
 assert.equal(c.withdrawn,true);
 assert.equal(c.permissionReview.outcome,'withdrawn');
 assert.equal(firm.owner,owner);
 assert.equal(see(owner).status,'withdrawn');
 assert.deepEqual(finances(f),before);
 assert.deepEqual(c.proof,proof);
 assert.throws(()=>resolve(),/状态已变化/);
 advance(s,start+shiftMs);
 assert.match(c.result,/撤回/);
 assert.equal(see('unrelated-person'),undefined);
});

test('a witnessed enforcement record permits actual reopening without dismissing the case or writing its outcome',()=>{
 const f=setup({execute:true}),{s,c,firm,owner,go,ask,resolve,see}=f;
 assert.equal(c.executed,true);
 assert.equal(firm.sealed,c.id);
 assert.ok(c.proof.includes('现场记录'));
 const employee=c.witnesses[0];
 assert.ok(Number.isInteger(employee),'simulation supplies a staff member in the actual enforcement shift');
 s.people[owner].friends={[employee]:{trust:2}}; // established relationship with this particular NPC
 ask();
 const before=finances(f);
 go(owner,'witness',{resident:employee});
 assert.equal(c.permissionReview.witness.index,employee);
 assert.equal(see(owner).confirmedBy,'scene-witness');
 assert.equal(JSON.stringify(see(owner)).includes('"index"'),false);
 assert.equal(firm.sealed,c.id);
 resolve();
 assert.equal(firm.sealed,0);
 assert.equal(c.lifted,true);
 assert.equal(c.result,'');
 assert.ok(c.proof.includes('现场记录')&&c.proof.includes('目击证言'));
 assert.deepEqual(finances(f),before);
 assert.equal(see(owner).status,'lifted');
});

test('changed office, transferred title, or lapse of case authority leaves the old request inert',()=>{
 for(const change of [
  f=>{f.s.people[f.chief].role=0},
  f=>{f.firm.owner='new-company-owner';f.firm.round=1},
  f=>{f.c.due=f.s.tick}
 ]){
  const f=setup();
  f.ask();f.attest(f.officer);
  const before=finances(f);
  change(f);
  assert.throws(()=>f.resolve(),/原签发人|状态已变化/);
  assert.equal(f.c.withdrawn,undefined);
  assert.equal(f.c.permissionReview.outcome,undefined);
  assert.equal(f.see('new-company-owner'),undefined);
  assert.deepEqual(finances(f).slice(0,2),before.slice(0,2));
 }
});

test('declining mediation records the choice and leaves the ordinary appeal/approval route available',()=>{
 const f=setup(),{c,chief,officer,firm,owner,go,see}=f;
 f.ask();f.attest(officer);f.resolve(chief,'withdrawOrder','decline');
 assert.equal(c.withdrawn,undefined);
 assert.equal(c.reply,'通知老板');
 assert.equal(firm.sealed,0);
 assert.equal(see(owner).status,'declined');
 go(owner,'appeal');
 assert.equal(c.appeal,true);
 go(chief,'withdrawOrder');
 assert.equal(c.withdrawn,true);
});

for(const execute of [false,true])test('formal World63 '+(execute?'reopens the witnessed workplace':'withdraws the independently reviewed order')+
 ', respects pause, and returns the same receipt on replay',async()=>{
 const env=sandbox(),clock={worldMs:start,paused:false,rate:50},app=world63OwnerEntry({});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const route='/api/world/world63/society',url='https://world63-permission-test.invalid';
 try{
  const [own,boss,agent,outside]=await Promise.all(Array.from({length:4},()=>guest(env.db)));
  const seeded=setup({owner:own.id,chief:boss.id,officer:agent.id,execute});
  clock.worldMs=seeded.s.now;
  const witnessed=seeded.c.witnesses?.[0];
  if(execute){
   assert.ok(Number.isInteger(witnessed));
   seeded.s.people[own.id].friends={[witnessed]:{trust:2}};
  }
  act(seeded.s,outside.id,{type:'stride',run:false});
  await env.XILE_DB.batch(writeState(env.XILE_DB,seeded.s,1));
  const send=(actor,a)=>app.fetch(new Request(url+route,{method:a?'POST':'GET',
   headers:{Origin:url,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
    ...(actor?{Cookie:'__Host-xile_session='+actor.token}:{})},...(a?{body:JSON.stringify({caseId:1,...a})}:{})}),env);
  const balances=()=>env.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
  const initial=balances();
  assert.equal((await send(null)).status,401);
  const startCase={type:'permissionReviewRequest',request:'permission-review-r1'};
  assert.equal((await send(own,startCase)).status,200);
  const world=await readState(env.XILE_DB);
  assert.equal(world.version,2);
  assert.equal(world.state.cases[0].permissionReview.owner,own.id);
  const viewOwn=await (await send(own)).json();
  assert.equal(viewOwn.cases[0].permissionReview.status,'pending');
  const viewOther=await (await send(outside)).json();
  assert.deepEqual(viewOther.cases,[]);
  const reviewAt=viewOwn.cases[0].permissionReview.at;
  const corroborate=execute?{type:'witness',resident:witnessed,request:'permission-witness-r1'}:
   {type:'permissionReviewAttest',reviewAt,request:'permission-attest-r1'};
  assert.equal((await send(execute?own:agent,corroborate)).status,200);
  const decide={type:'permissionReviewResolve',reviewAt,request:'permission-decide-r1',
   motion:execute?'standDown':'withdrawOrder',choice:'accept'};
  clock.paused=true;clock.rate=0;
  assert.equal((await send(boss,decide)).status,409);
  assert.equal((await readState(env.XILE_DB)).version,3);
  clock.paused=false;clock.rate=50;
  assert.equal((await send(boss,decide)).status,200);
  const retry=await send(boss,decide);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).replay,true);
  const final=await readState(env.XILE_DB);
  assert.equal(final.version,4);
  const resolved=final.state.cases[0],outcome=execute?'lifted':'withdrawn';
  assert.equal(resolved[outcome],true);
  assert.equal(resolved.permissionReview.outcome,outcome);
  assert.equal(resolved.permissionReview.witness.by,execute?own.id:agent.id);
  assert.equal(resolved.result,'');
  assert.equal(final.state.firms[seeded.initialFirms].sealed,0);
  assert.equal(final.state.firms[seeded.initialFirms].owner,own.id);
  if(execute)assert.ok(resolved.proof.includes('目击证言'));
  assert.deepEqual(balances(),initial);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(boss.id).n,1);
  const finalOwn=await (await send(own)).json();
  assert.equal(finalOwn.cases[0].permissionReview.status,outcome);
  for(const uid of [own.id,boss.id,agent.id])assert.equal(JSON.stringify(finalOwn.cases[0].permissionReview).includes(uid),false);
 }finally{env.db.close()}
});

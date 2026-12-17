import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import worker,{processWorld} from './worker.mjs';
import {create,act,advance,quote,view} from './model.mjs';
import {presence} from './presence.mjs';
import {readState} from './storage.mjs';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {national} from '../../site/city2d-grid.js';

function setup(){
 const e=sandbox();
 e.now=0;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:e.now,rate:50});
 return e
}
const send=(env,id,a)=>processWorld(env,id,{request:crypto.randomUUID(),...a});
function hireForFixture(s,id,firm,role,answers){
 const apply={type:'apply',firm,role};
 if(national){
  // National applications must obtain the real certificate; the fixture
  // does not write one directly or bypass the public-service requirement.
  assert.throws(()=>act(s,id,apply),/岗位考核/);
  act(s,id,{type:'exam',op:'begin',firm,role});
  for(const choice of answers){
   const q=s.people[id].exam.question,answer=q.choices.indexOf(choice);
   assert.ok(answer>=0,q.title);
   act(s,id,{type:'exam',op:'answer',firm,role,ticket:q.ticket,answer});
  }
 }
 act(s,id,apply);
}
test('standalone presence, same floor, hidden identities, timeout and explicit departure',async()=>{
 const e=setup(),db=e.XILE_DB,a=await guest(e.db),b=await guest(e.db);
 const room={room:'district-0-3:1',x:420,y:100};
 const v=await presence(db,a.id,room,20000);
 const nearby=await presence(db,b.id,room,20001);
 assert.equal(nearby.nearby[0].alias,v.alias);
 assert.ok(!JSON.stringify(nearby).includes(a.id));
 assert.equal((await presence(db,b.id,{...room,room:'district-0-3:2'},20002)).nearby.length,0);
 assert.equal((await presence(db,b.id,room,28001)).nearby.length,0);
 await presence(db,b.id,{leave:true},28002);
 assert.equal((await presence(db,a.id,room,28003)).nearby.length,0);
 assert.equal((await readState(db)).version,0)
});
test('same website session and bank schema, wrong clock fails closed',async()=>{
 const e=setup(),a=await guest(e.db);
 e.SOCIETY='enabled';
 const origin='https://xn--fjqs1p.shop';
 const post=()=>worker.fetch(new Request(origin+'/api/world/society',{method:'POST',
  headers:{origin,cookie:'__Host-xile_session='+a.token,'content-type':'application/json'},
  body:JSON.stringify({type:'shop',firm:6,price:18,request:'web-session'})}),e);
 const clock=e.WORLD_CLOCK.fetch;
 e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:60});
 assert.equal((await post()).status,503);
 assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts').get().deposit,2000);
 e.WORLD_CLOCK.fetch=clock;
 assert.equal((await (await post()).json()).account.deposit,1982)
});
test('concurrent buyers, frozen seller, replay and inventory conservation',async()=>{
 const e=setup(),{id}=await guest(e.db),a=await guest(e.db),b=await guest(e.db);
 await send(e,id,{type:'shop',firm:6,price:18});
 const listed=await send(e,id,{type:'sell',item:6,price:26});
 const order={type:'purchase',sale:listed.me.offer.id,price:26,request:'purchase1'};
 e.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
 await assert.rejects(processWorld(e,a.id,order),/冻结/);
 assert.equal((await processWorld(e,a.id)).account.deposit,2000);
 assert.ok((await processWorld(e,id)).me.offer);
 e.db.exec('UPDATE bank_accounts SET frozen=0');
 const outcomes=await Promise.allSettled([a,b].map(g=>processWorld(e,g.id,order)));
 const winners=outcomes.filter(o=>o.status==='fulfilled');
 assert.equal(winners.length,1);
 const winner=[a,b][outcomes.indexOf(winners[0])];
 const receipt=await processWorld(e,winner.id,order);
 assert.equal(receipt.replay,true);assert.equal(receipt.account.deposit,1974);
 assert.equal(receipt.me.bag[6],1);
 assert.equal((await processWorld(e,id)).account.deposit,2008);
 assert.equal((await readState(e.XILE_DB)).state.firms[6].stock,7)
});
test('legacy state promoted without changing receipts or rewriting unchanged entities',async()=>{
 const e=setup(),{id}=await guest(e.db);
 const old=create(0);delete old.nextSale;
 e.db.prepare('INSERT INTO society_world VALUES(1,5,?)').run(JSON.stringify(old));
 await send(e,id,{type:'apply',firm:6,role:0});
 await send(e,id,{type:'start'});
 const {state,version}=await readState(e.XILE_DB);
 assert.equal(version,7);assert.ok(state.people[id].work);
 assert.equal(e.db.prepare('SELECT COUNT(*) n FROM society_entities WHERE revision=7').get().n,1)
});
test('road project delays flour without duplicate charges, cross-role diversion',()=>{
 const s=create(0);
 hireForFixture(s,'builder',21,0,[jobAt(s.firms[21],0).duty,'25%']);
 hireForFixture(s,'driver',8,1,[jobAt(s.firms[8],1).duty,'25%']);
 advance(s,shiftMs);
 assert.equal(s.firms[6].freight.source,19);
 for(const id of ['builder','driver']){
  act(s,id,{type:'start'});act(s,id,{type:'duty'})
 }
 act(s,'builder',{type:'roadworks'});
 advance(s,2*shiftMs);assert.equal(s.firms[6].freight.delayed,true);
 act(s,'driver',{type:'reroute',firm:6});
 advance(s,3*shiftMs);assert.equal(s.firms[6].received,1)
});
test('365 days preserve funds, quantities and recent intercity activity',()=>{
 const funds=s=>s.treasury+s.firms.reduce((v,f)=>v+f.cash,0)+s.npcs.reduce((v,n)=>v+n.funds,0);
 const s=create(0),balance=funds(s);
 advance(s,360*86400000);
 const routes=[6,18,20,32],previous=routes.map(i=>s.firms[i].received);
 advance(s,365*86400000);
 assert.equal(funds(s),balance);
 routes.forEach((i,n)=>assert.ok(s.firms[i].received>previous[n]));
 for(const f of s.firms)assert.ok(f.stock>=0&&f.cash>=0&&Number.isSafeInteger(quote(f)))
});
test('a signed one-week lease stays independent of offline decisions and rent is paid once',async()=>{
 const e=setup(),a=await guest(e.db),b=await guest(e.db);
 const rent={type:'lease',unit:0,request:'rent-unit-0'};
 const tenant=await processWorld(e,a.id,rent);
 assert.equal(tenant.account.deposit,1940);assert.equal(tenant.firms[9].cash,6060);
 await assert.rejects(processWorld(e,b.id,rent),/租用/);
 await send(e,a.id,{type:'rest'});
 await assert.rejects(send(e,a.id,{type:'rest'}));
 e.now=shiftMs*42;
 assert.equal((await processWorld(e,b.id,rent)).account.deposit,1940);
 assert.equal((await processWorld(e,a.id)).account.deposit,1940)
});
test('a witness must have been present and know the requester',()=>{
 const s=create(0),go=(id,type,rest={})=>act(s,id,{type,...rest});
 const firm=s.firms.length,crew=5*firm;
 go('owner','found',{name:'新企业',city:0,sector:6});
 hireForFixture(s,'officer',1,0,['一次告知缺项','申报并回避','按职权和必要范围处理','核验凭据和用途']);
 for(let i=0;i<2;i++){
  go('owner','shop',{firm:6,price:quote(s.firms[6])});
  go('owner','shareMeal',{resident:crew+4});
  if(i===0)advance(s,shiftMs)
 }
 go('citizen','complain',{firm});go('officer','reply',{caseId:1,choice:'执行'});
 assert.throws(()=>go('owner','witness',{caseId:1,resident:crew+4}));
 advance(s,shiftMs*2);
 assert.throws(()=>go('owner','witness',{caseId:1,resident:crew}));
 go('owner','witness',{caseId:1,resident:crew+4});
 assert.ok(s.cases[0].proof.includes('目击证言'))
});

test('independent crews, real public service payment, cooperative rescue and debt settlement',()=>{
 const s=create(0);
 const total=()=>s.treasury+s.npcs.reduce((v,n)=>v+n.funds,0)+s.firms.reduce((v,f)=>v+f.cash,0);
 const before=total(),firm=s.firms.length;
 act(s,'owner',{type:'found',name:'私营茶楼',city:0,sector:6});
 act(s,'owner',{type:'loan',firm});
 const old=view(s,'visitor');
 assert.notEqual(old.firms[6].crew[0].id,old.firms[firm].crew[0].id);
 const f=s.firms[firm],bank=s.firms[3];
 for(let i=5*firm;i<5*(firm+1);i++){s.npcs[i].funds+=80;f.cash-=80}
 s.treasury+=f.cash;f.cash=0;f.open=false;
 const plan=view(s,'visitor').firms[firm].succession;
 assert.equal(plan.votes,5);
 const request={type:'rescue',firm,round:0,price:plan.relief};
 const previous=bank.cash;
 assert.equal(act(s,'helper',request),-600);
 assert.throws(()=>act(s,'rival',request));
 assert.ok(f.open&&f.collective);
 assert.equal(f.debt,0);assert.equal(bank.cash,previous+550);
 assert.throws(()=>act(s,'owner',{type:'draw',firm}));
 assert.throws(()=>act(s,'helper',{type:'draw',firm}));
 assert.equal(total(),before+1100);
 act(s,'resident',{type:'complain',firm});
 assert.equal(total(),before+1100)
});

test('family care belongs to everyone, introductions and reciprocity remain personal',()=>{
 const s=create(0);
 const talk=(id,type,args={})=>act(s,id,{type,resident:30,...args});
 for(const id of ['lin','wang'])talk(id,'introduce');
 const task=view(s,'lin').contacts[0];
 talk('lin','helpNeighbor',task.kind?{day:0,kind:task.kind}:{});
 assert.ok(view(s,'wang').contacts[0].done);
 assert.throws(()=>talk('wang','helpNeighbor',{day:0,kind:task.kind}));
 talk('lin','shop',{firm:6,price:quote(s.firms[6])});
 talk('lin','shareMeal');
 talk('lin','introduceFriend');
 assert.equal(view(s,'lin').contacts.length,2);
 assert.equal(view(s,'wang').contacts.length,1);
 const before=s.firms[6].cash;
 talk('lin','askFavor');
 assert.equal(s.firms[6].cash,before+18);
 assert.throws(()=>talk('lin','askFavor'));
 assert.throws(()=>talk('wang','introduceFriend'));
 assert.ok(!view(s,'wang').me.letters.some(t=>t.includes('请你吃')));
 advance(s,6*shiftMs);
 assert.equal(view(s,'lin').contacts[0].done,false)
});
test('nearby people hear a confirmed dispute in the original room only, never a fabricated or stale report',async()=>{
 const e=setup(),db=e.XILE_DB,a=await guest(e.db),b=await guest(e.db);
 const point={room:'street',x:160,y:200,dispute:{kind:'scuffle'}};
 const see=async(t,spot=point)=>(await presence(db,b.id,spot,Date.now(),t)).nearby[0]?.dispute;
 await presence(db,a.id,point);
 assert.equal(await see(0),undefined);
 await send(e,a.id,{type:'compete',npc:32,kind:'seize',spot:{x:12,y:18}});
 await presence(db,a.id,{...point,x:460});
 const report=await see(1000);
 assert.deepEqual({...report,key:''},{x:160,y:200,key:'',kind:'seize',target:'civic-32',settled:false});
 assert.equal(await see(410000),undefined);
 await presence(db,a.id,{...point,room:'district-0-3:2'});
 assert.equal(await see(2000,{...point,room:'district-0-3:2'}),undefined)
});
test('seven municipal housing markets charge once and never credit a company',async()=>{
 const e=setup(),b=await guest(e.db);
 for(let city=3;city<10;city++){
  const a=await guest(e.db),rent={type:'lease',unit:city*30,request:crypto.randomUUID()};
  const before=await processWorld(e,a.id);
  const tenant=await processWorld(e,a.id,rent);
  assert.equal(tenant.account.deposit,1940);
  assert.equal(tenant.me.lease.city,city);
  assert.deepEqual(tenant.firms.map(f=>f.cash),before.firms.map(f=>f.cash));
  assert.equal((await processWorld(e,a.id,rent)).account.deposit,1940);
  await assert.rejects(processWorld(e,b.id,rent),/租用/)
 }
});

import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act,quote} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {districtSites} from '../site/city2d-development.js';
import {wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {national} from '../site/city2d-grid.js';

const now=120*shiftMs,oldCid='old-role-enterprise',newCid='new-role-enterprise',event='historic-role-enterprise';
const epoch='national-initial-world.formal.v2';

async function setup(t,kind){
 const fixture=createIsolatedLineageHomeFixture(now),{env}=fixture,db=env.db,sql=env.XILE_DB;
 t.after(()=>db.close());const actor=await guest(db,2500),neighbor=await guest(db,2500);
 const s=create(now),unit=wards.findIndex(x=>x.city===0),rent={type:'lease',unit};
 assert.equal(act(s,actor.id,rent),-60);
 const p=s.people[actor.id];Object.assign(p,{cid:oldCid,generation:2});
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 const receipt=(by,k,command,delta,version)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(by,k,typeof command==='string'?command:JSON.stringify(command),delta,version,now);
 await sql.batch([receipt('',epoch,'initial-national-world',0,2),...writeState(sql,s,2)]);
 await sql.batch([receipt(actor.id,'fixture-rent',rent,-60,3),...writeState(sql,s,3)]);
 let version=3;
 const mutate=async(who,a,id,spot)=>{
  const delta=act(s,who.id,a,undefined,spot),v=++version;
  await sql.batch([receipt(who.id,id,a,delta,v),...writeState(sql,s,v)]);return delta
 };
 const price=quote(s.firms[6]);
 assert.equal(await mutate(actor,{type:'shop',firm:6,price},'fixture-own-food'),-price);
 const house=p.lease;
 const key=createHash('sha256').update(JSON.stringify([actor.id,oldCid,2,epoch,now,house.unit,house.until])).digest('hex');
 p.leasedHomeBuild={leaseKey:key,revision:1,diff:{floor:1}};
 let company=null,owner=actor.id,cost=0;
 if(kind==='direct-owner'||kind==='other-owner'){
  const who=kind==='direct-owner'?actor:neighbor;owner=who.id;
  const name='隔离营运校验公司';
  cost=await mutate(who,{type:'found',city:0,sector:6,name},'legitimate-company-found');
  assert.equal(cost,-500);
  company=s.firms.find(f=>f.name===name);
  assert.equal(company.owner,who.id);
 }else if(kind==='registered-store'){
  const parcel=districtSites[0],spot={room:parcel.id+':1',x:420,y:250};
  s.development??={};s.development[parcel.id]={phase:'open',kind:1};
  cost=await mutate(actor,{type:'enterprise',id:parcel.id,op:'register'},'actual-counter-business-registration',spot);
  assert.equal(cost,-120);
  assert.equal(await mutate(actor,{type:'enterprise',id:parcel.id,op:'open'},'actual-counter-open',spot),0);
  company=s.enterprises[parcel.id];
  assert.equal(company.owner,actor.id);assert.equal(company.cash,120);assert.equal(company.open,true);
 }else if(kind==='legal-association'){
  assert.equal(await mutate(actor,{type:'association',op:'create',name:'试验行业协会',city:0,circle:1},'actual-association-setup'),0);
  const group=s.associations.find(x=>x.owner===actor.id);
  cost=await mutate(actor,{type:'association',op:'register',group:group.id,name:'隔离期刊法人',form:0,industry:0},'actual-corporate-setup');
  assert.equal(cost,-120);company=group;
  assert.equal(group.owner,actor.id);assert.equal(group.cash,120);
 }else{
  const firm=6,role=0;
  assert.equal(await mutate(actor,{type:'apply',firm,role},'actual-job-appointment'),0);
  assert.equal(p.firm,firm);assert.equal(p.role,role);assert.equal(p.work,null);
  assert.ok(s.firms[firm].staff.includes(actor.id));
  if(kind==='settled-job'){
   assert.equal(await mutate(actor,{type:'quit'},'actual-released-appointment'),0);
   assert.ok(!s.firms[firm].staff.includes(actor.id));assert.equal(p.firm,null);
  }
  if(kind==='roster-still-holds') {p.firm=null;p.role=null;}
  company=s.firms[firm];
 }
 // Synthetic terminal state already in fixture, never execute a death action.
 p.deceased=true;p.lifeStatus='deceased';p.health=0;
 await sql.batch(writeState(sql,s,++version));
 db.prepare('INSERT INTO fixture_lineage VALUES(?,?,?,?,?,?,?,?,?,?)').run(event,actor.id,fixture.world,epoch,now,now,oldCid,2,JSON.stringify(house),newCid);
 const submit=who=>fixture.apply(new Request(fixture.endpoint,{method:'POST',headers:{Cookie:'__Host-xile_session='+(who??actor).token},
  body:JSON.stringify({event,nextCid:newCid,world:fixture.world})}));
 const list=name=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();
 const balances=()=>list('bank_accounts');
 const roster=()=>list('society_entities').filter(x=>x.kind==='firms');
 const snapshot=()=>Object.fromEntries(['society_world','society_entities','society_receipts','bank_accounts'].map(x=>[x,list(x)]));
 return {actor,neighbor,owner,company,cost,price,p,submit,snapshot,balances,roster,read:()=>readState(sql)};
}

(national?test:test.skip)('existing role, employer roster, corporations and licensed merchants are not inherited through personal game assets',async t=>{
 for(const kind of ['active-job','roster-still-holds','direct-owner','registered-store','legal-association'])await t.test(kind,async sub=>{
  const q=await setup(sub,kind),base=q.snapshot();
  assert.equal(q.p.bag[6],1);
  assert.equal(q.balances().find(r=>r.user_id===q.actor.id).deposit,2500-60-q.price+q.cost);
  assert.equal((await q.submit(q.neighbor)).status,403);
  for(const r of [await q.submit(),await q.submit()]){
   assert.equal(r.status,409);assert.equal((await r.json()).code,'enterprise-scope-review');
  }
  assert.deepEqual(q.snapshot(),base,'no instant exit, accounting credit, firm close or manager replacement');
 });
});

(national?test:test.skip)('lawfully ended employment or another operator does not block the same player wallet and own bag',async t=>{
 for(const kind of ['settled-job','other-owner'])await t.test(kind,async sub=>{
  const q=await setup(sub,kind),base=q.snapshot(),roster=q.roster(),bank=q.balances();
  const prior=await q.read();
  assert.equal((await q.submit()).status,201);
  const state=(await q.read()).state,p=state.people[q.actor.id];
  assert.equal(p.cid,newCid);assert.equal(p.generation,3);
  assert.deepEqual(p.bag,q.p.bag);assert.equal(p.firm,null);assert.equal(p.role,null);
  assert.deepEqual(q.roster(),roster);assert.deepEqual(q.balances(),bank);
  assert.deepEqual(state.firms,prior.state.firms);
  const done=q.snapshot();
  assert.equal(done.society_receipts.length,base.society_receipts.length+1);
  assert.equal(done.society_receipts.find(r=>r.request_id.startsWith('isolated-lineage-home:')).delta,0);
  assert.equal((await q.submit()).status,200);assert.deepEqual(q.snapshot(),done);
 });
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {planPublicCameraUse} from './cabinet-camera-wear-candidate.mjs';

const at=1700000000000,firm=11,tool='camera';
const source=readFileSync(new URL('../../site/city2d-pocket.js',import.meta.url),'utf8');
const only=(a,b)=>{
 const n=source.indexOf(a),e=source.indexOf(b,n+a.length);
 assert.ok(n>=0&&e>n);return source.slice(n,e)
};
function gameClick(){
 const calls=[],image={},download={},target={
  querySelector:key=>key==='img'?image:download,
  showModal:()=>calls.push('local-modal')
 };
 const f=new Function('calls','snap','forbidden',
  "const key='camera',notebookKey='notebook',allowed=()=>true,save=forbidden,post=forbidden;"+
  "const pad={firstElementChild:{style:{}}};let held=true,pointer=7,aim={};const setTimeout=(fn,delay)=>{if(delay!==220)throw Error('wrong release delay');fn()};"+
  "const canvas={toDataURL:type=>{calls.push(type);return 'data:image/png;base64,TEST'}};const clear=()=>calls.push('clear');"+
  only(' function use(){',' function drag(e){')+
  source.split('\n').find(l=>l.startsWith(' pad.onclick='))+
  'return pad;')(calls,target,()=>assert.fail('no effect writes or image upload'));
 f.onclick({detail:0});
 return {calls,image,download}
}
async function fixture(t){
 const env=sandbox(),{db,XILE_DB}=env,app=world63OwnerEntry({});
 t.after(()=>db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:1000,rate:1.5,paused:false,
   protocol:'world63-dual-phase-v1',revision:3})}});
 const a=await guest(db),b=await guest(db),s=create(at);
 for(const u of [a,b])act(s,u.id,{type:'stride',run:false});
 Object.assign(s.people[a.id],{cid:'fixture-camera-current-a',generation:2});
 Object.assign(s.people[b.id],{cid:'fixture-camera-current-b',generation:3});
 const sql=(q,...args)=>XILE_DB.prepare(q).bind(...args);
 const receipt='INSERT INTO society_receipts VALUES(?,?,?,?,?,?)';
 await XILE_DB.batch([sql(receipt,'','national-initial-world.formal.v1','initial-national-world',0,1,at-60000),...writeState(XILE_DB,s,1)]);
 const origin='https://ordinary-camera-cabinet.invalid',entry='/api/world/world63/society';
 const send=async(u,body,tail='')=>{
  const r=await app.fetch(new Request(origin+entry+tail,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(body?{method:'POST',body:JSON.stringify(body)}:{})
  }),env);
  assert.equal(r.status,200);return r.json()
 };
 const enter=u=>send(u,{room:'district-0-11:1',x:166,y:236},'/presence');
 const counter=(u,choice,request,ticket)=>send(u,{type:'counter',choice,firm,tool,request,ticket});
 const head=()=>readState(XILE_DB),epoch=await readWorld63Epoch(XILE_DB);
 function seed(value,max){
  db.exec('CREATE TEMP TABLE fixture_public_camera_condition(epochId TEXT,epochMs INTEGER,firm INTEGER,tool TEXT,value INTEGER,max INTEGER, PRIMARY KEY(epochId,epochMs,firm,tool), CHECK(value BETWEEN 0 AND max))');
  db.prepare('INSERT INTO fixture_public_camera_condition VALUES(?,?,?,?,?,?)').run(epoch.request_id,epoch.world_ms,firm,tool,value,max)
 }
 const condition=()=>db.prepare('SELECT * FROM fixture_public_camera_condition').get();
 const proof=(frame,u)=>({epochId:epoch.request_id,epochMs:epoch.world_ms,firm,tool,actor:u.id,
  cid:frame.me.cid,generation:frame.me.generation,ticket:frame.me.carried.ticket});
 const known=(u,id)=>db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(u.id,id);
 const count=u=>db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor=?').get(u.id).n;
 const plan=async(u,p,id,overrides={})=>{
  const row=await head(),old=known(u,id);
  return {row,id,u, result:planPublicCameraUse({state:row.state,actor:u.id,epoch,proof:p,id,
   condition:condition(),previous:old&&JSON.parse(old.command),...overrides})}
 };
 const commit=async prepared=>{
  const {row,id,u,result}=prepared;
  assert.equal(result.ok,true);assert.equal(result.replay,false);
  const update=sql('UPDATE fixture_public_camera_condition SET value=? WHERE epochId=? AND epochMs=? AND firm=? AND tool=?',
   result.outcome.value,epoch.request_id,epoch.world_ms,firm,tool);
  // Same production-shaped version trigger; only this test-owned state table
  // and isolated SQLite receipts can be written from here.
  await XILE_DB.batch([sql(receipt,u.id,id,JSON.stringify(result.receipt),0,row.version+1,at),
   update,...writeState(XILE_DB,row.state,row.version+1,row.previous)]);
 };
 return {a,b,send,enter,counter,head,seed,proof,plan,commit,condition,count,known,epoch};
}

test('original borrowed camera click renders at the device only; no wear fields or use receipt',async t=>{
 const f=await fixture(t);await f.enter(f.a);
 const loan=await f.counter(f.a,'borrowTool','first-camera-ticket');
 assert.deepEqual(Object.keys(loan.me.carried).sort(),['at','firm','ticket','tool']);
 const before=await f.head(),total=f.count(f.a);
 assert.deepEqual(Object.keys(before.state.firms[firm].loanTool).sort(),['actor','ticket']);
 const local=gameClick();
 assert.deepEqual(local.calls,['image/png','clear','local-modal']);
 assert.equal(local.image.src,local.download.href);
 const back=await f.send(f.a);
 assert.equal(back.readOnly,true);assert.deepEqual(back.me.carried,loan.me.carried);
 assert.equal((await f.head()).version,before.version);assert.equal(f.count(f.a),total);
});

test('last verified unit is consumed once through an isolated receipt; exact replay is not another capture',async t=>{
 const f=await fixture(t);await f.enter(f.a);await f.counter(f.a,'borrowTool','first-camera-ticket');
 f.seed(1,2);const frame=await f.send(f.a),p=f.proof(frame,f.a),id='one-fixture-use';
 const before=await f.head(),initial=f.count(f.a);
 const plans=await Promise.all([f.plan(f.a,p,id),f.plan(f.a,p,id)]);
 assert.equal(plans[0].row.version,plans[1].row.version);
 assert.equal(plans[0].result.grantCapture,true);
 assert.deepEqual(plans[0].result.outcome,{value:0,max:2});
 await f.commit(plans[0]);
 await assert.rejects(f.commit(plans[1]),/society_conflict|UNIQUE constraint/);
 assert.deepEqual((await f.plan(f.a,p,id)).result,{ok:true,replay:true,grantCapture:false,outcome:{value:0,max:2}});
 assert.deepEqual((await f.plan(f.a,p,'next-fixture-use')).result,{ok:false,code:'needs-service',outcome:{value:0,max:2}});
 assert.equal(f.condition().value,0);assert.equal(f.count(f.a),initial+1);assert.equal((await f.head()).version,before.version+1);
 const after=await f.send(f.a);
 assert.deepEqual(after.me.carried,frame.me.carried);assert.deepEqual(after.account,frame.account);
 assert.deepEqual(after.ledger,frame.ledger);assert.equal(after.firms[firm].cameraCondition,undefined)
});

test('unbound data is unavailable; return/reborrow keeps physical wear without sharing the old ticket or receipts',async t=>{
 const f=await fixture(t);await f.enter(f.a);await f.enter(f.b);
 await f.counter(f.a,'borrowTool','first-camera-ticket');f.seed(1,2);
 const before=await f.send(f.a),p=f.proof(before,f.a),id='scope-fixture-use';
 assert.deepEqual((await f.plan(f.a,p,id,{condition:null})).result,{ok:false,code:'unknown-condition'});
 assert.deepEqual((await f.plan(f.a,{...p,cid:'some-previous-life'},id)).result,{ok:false,code:'no-current-proof'});
 assert.deepEqual((await f.plan(f.a,{...p,epochMs:p.epochMs+1},id)).result,{ok:false,code:'no-current-proof'});
 await f.commit(await f.plan(f.a,p,id));
 await f.counter(f.a,'returnTool','first-camera-return',p.ticket);
 await f.counter(f.b,'borrowTool','second-camera-ticket');
 const frame=await f.send(f.b),second=f.proof(frame,f.b);
 assert.notEqual(second.ticket,p.ticket);
 assert.equal((await f.plan(f.b,p,id)).result.code,'no-current-proof');
 assert.equal((await f.plan(f.a,p,id)).result.code,'no-active-loan');
 assert.equal(f.count(f.a),3);assert.equal(f.count(f.b),1);assert.equal(f.condition().value,0);
 assert.ok(f.known(f.a,id));assert.equal(f.known(f.b,id),undefined);
 assert.deepEqual((await f.plan(f.b,second,id)).result,{ok:false,code:'needs-service',outcome:{value:0,max:2}});
 assert.equal((await f.send(f.a)).me.carried,undefined);
 await f.counter(f.b,'returnTool','second-camera-return',second.ticket);
 await f.counter(f.a,'borrowTool','third-camera-ticket');
 const third=f.proof(await f.send(f.a),f.a);
 assert.notEqual(third.ticket,p.ticket);
 assert.deepEqual((await f.plan(f.a,third,id)).result,{ok:false,code:'different-request-scope'});
 assert.deepEqual((await f.plan(f.a,third,'third-ticket-new-use')).result,{ok:false,code:'needs-service',outcome:{value:0,max:2}});
});

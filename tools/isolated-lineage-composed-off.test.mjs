import assert from 'node:assert/strict';
import test from 'node:test';
import {world63AuthEntry} from '../development/society/world63-auth-entry.mjs';
import {guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {writeState} from '../development/society/storage.mjs';
import {national} from '../site/city2d-grid.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {wards} from '../site/city2d-atlas.js';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';
import {makeLineageQaEvidence} from './isolated-lineage-qa-evidence.mjs';

(national?test:test.skip)('pinned 7ff reads stay off while the isolated same-owner QA package uses the existing write boundary',async t=>{
 const now=120*shiftMs, f=makeIsolatedLineageOptions({initial:now}),{db,env}=f,sql=env.XILE_DB;
 t.after(()=>db.close());const a=await guest(db,710),state=create(now);
 const unit=wards.findIndex(x=>x.city===0),command={type:'lease',unit},cost=act(state,a.id,command);
 const p=state.people[a.id];p.cid='qa-existing-native-cid';p.generation=1;
 const epoch='national-initial-world.formal.v2',api='/api/world/world63/society';
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const put=(actor,id,cmd,delta,version)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind(actor,id,cmd,delta,version,now);
 await sql.batch([put('',epoch,'initial-national-world',0,2),...writeState(sql,state,2)]);
 await sql.batch([put(a.id,'original-lease',JSON.stringify(command),cost,3),...writeState(sql,state,3)]);
 const readState=()=>({
  cash:db.prepare('SELECT balance FROM users WHERE id=?').get(a.id).balance,
  deposit:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,
  writes:db.prepare('SELECT total_changes() n').get().n
 });
 const prior=readState();
 let sourceCalls=0;
 const entry=world63AuthEntry({}, {api,readOwnContinuation:()=>{sourceCalls++},privateSwimQualification:{read(){sourceCalls++}}});
 const req=(path,method='GET',base='https://isolated-official-shape.invalid')=>
  new Request(base+path,{method,headers:{Cookie:'__Host-xile_session='+a.token}});
 const view=await entry.fetch(req(api),env);assert.equal(view.status,200,await view.clone().text());
 const body=await view.json();assert.equal(body.readOnly,true);assert.equal(body.account.deposit,prior.deposit);
 assert.equal(Object.hasOwn(body,'continuationPreview'),false);assert.equal(sourceCalls,0);
 assert.equal((await entry.fetch(req(api,'POST'),env)).status,405,'raw GET entry only');
 for(const path of ['/__lineage_qa/preview','/__lineage_qa/options','/__lineage_qa/result','/__lineage_qa/execute'])
  assert.equal((await entry.fetch(req(path),env)).status,404,'the official-shaped entry owns no tools-only endpoint');
 for(const method of ['GET','POST'])
  assert.equal((await f.fetch(req('/__lineage_qa/execute',method,'http://127.0.0.1'))).status,404);
 const gated=makeIsolatedLineageOptions({initial:now,mode:'isolated-own-lineage-joined-v1'});
 t.after(()=>gated.db.close());
 assert.equal((await gated.fetch(req('/__lineage_qa/execute','GET','http://127.0.0.1'))).status,405,
  'even explicit test mode cannot turn GET into execution');
 assert.deepEqual(readState(),prior);
 const own=await makeLineageQaEvidence(); // Uses the same exact 7ff-auth import, isolated SQLite only.
 assert.equal(own.executeHttp,201);
 assert.equal(own.before.accountHash,own.after.accountHash);
 assert.deepEqual(own.continuationReceipt,{count:1,delta:0,original:true});
});

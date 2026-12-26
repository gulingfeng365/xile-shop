// G10 reuses society and bank records inside its own fixture, never the
// occupation pilot schema. No dump, DB id, credential or user input.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const sha=s=>createHash('sha256').update(s).digest('hex');
const load=(dir,file)=>import(pathToFileURL(resolve(dir,file+'.mjs')));
const household=(dir,name)=>load(dir,'development/society/world63-household-demand-'+name);
const schema={
  index:['society_bank_history','society_changes'],
  table:['anchor','bank_accounts','household_trial_meta','society_entities','society_receipts','society_world','users'],
  trigger:['household_proof_kept','household_proof_locked','household_receipt_guard','society_guard','society_post']
};
const expected=Object.entries(schema).flatMap(([type,items])=>items.map(name=>[type,name]));
function snapshot(db,catalog){
  const entries=db.prepare("SELECT type,name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name").all();
  assert.deepEqual(entries.map(({type,name})=>[type,name]),expected);
  assert.equal(db.prepare('SELECT 1 AS ok WHERE '+catalog).get()?.ok,1);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  const tables={};
  for(const t of schema.table){
    const rows=db.prepare('SELECT * FROM '+t).all().map(row=>JSON.stringify(row)).sort();
    tables[t]={count:rows.length,sha256:sha(JSON.stringify(rows))};
  }
  assert.equal(tables.users.count,4);
  assert.equal(tables.bank_accounts.count,4);
  assert.equal(tables.household_trial_meta.count,1);
  assert.equal(tables.society_world.count,1);
  assert.equal(tables.society_receipts.count,37);
  assert.equal(db.prepare("SELECT count(*) n FROM users WHERE username=id AND password_hash='' AND password_salt='' AND created_at='' AND balance=0").get().n,4);
  assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE command='synthetic-household-fixture' AND version=1 AND actor=''").get().n,1);
  assert.equal(db.prepare('SELECT version FROM society_world').get().version,37);
  const marker=db.prepare('SELECT pilot_id,epoch,mode,actor,proof,frames FROM household_trial_meta').get();
  const {pilot_id:pilotId,epoch,mode,actor}=marker;
  const scope={pilotId,epoch,mode};
  assert.deepEqual(scope,{pilotId:'trial-household-jinghu',epoch:'synthetic.household.trial.1',mode:'isolated-nonplayer-v1'});
  const proof=JSON.parse(marker.proof),frames=JSON.parse(marker.frames);
  assert.equal(proof.epoch,epoch);
  assert.equal(proof.household.holder,actor);
  assert.equal(proof.household.members.length,4);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor).deposit,24);
  assert.deepEqual(frames.map(f=>f.operation),['counter','walk','checkout','return','walk','walk','walk','walk','consume',null]);
  assert.ok(frames.every((f,i)=>f.version===37+i));
  return {scope,tables,definitions:entries.map(({type,name,sql})=>[type,name,sha(sql)])};
}

export async function replayHousehold(dir){
  const {prepareHouseholdTrial}=await load(dir,'tools/xl32-g10-household-store');
  const {householdCatalog}=await household(dir,'gateway');
  const {statements,initialVersion,steps}=await prepareHouseholdTrial();
  assert.equal(initialVersion,37);
  assert.equal(steps,9);
  const from=new DatabaseSync(':memory:'),to=new DatabaseSync(':memory:'),operations=[];
  try{
    for(const db of [from,to])db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
    for(const {sql,params} of statements){
      const head=/^(?:CREATE (TABLE|INDEX|TRIGGER)|INSERT INTO) ([a-z_]+)\b/.exec(sql);
      assert.ok(head && schema[head[1]?.toLowerCase()??'table'].includes(head[2]),'unexpected household seed statement');
      const stmt=from.prepare(sql);
      assert.equal(stmt.sourceSQL.trim(),sql.trim(),'trailing text in statement');
      stmt.run(...params);
      // Use SQLite's literal quoting. Never interpolate input values.
      const raw=stmt.expandedSQL.trim(),command=raw.endsWith(';')?raw:raw+';';
      assert.ok(!command.includes('\0')&&Buffer.byteLength(command)<100000);
      operations.push(command);
      to.exec(command);
    }
    for(const db of [from,to])db.exec('COMMIT');
    const proof=snapshot(from,householdCatalog);
    assert.deepEqual(snapshot(to,householdCatalog),proof);
    assert.throws(()=>to.exec(operations[0]),/already exists/);
    assert.throws(()=>to.exec('DELETE FROM household_trial_meta'),/proof locked/);
    return {...proof,operations,sha256:sha(JSON.stringify(operations))};
  }finally{from.close();to.close()}
}

export async function confirmHousehold(dir,db,old,scope){
  const {createProtectedHouseholdPilot}=await household(dir,'gateway');
  const {householdExperiencePath}=await household(dir,'experience');
  const origin='https://replay.invalid',uid=randomUUID();
  const env={WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',POP_HOUSEHOLD_PILOT_DB:db,XILE_DB:old,
    WORLD63_POP_HOUSEHOLD_ID:scope.pilotId,WORLD63_POP_HOUSEHOLD_EPOCH:scope.epoch,
    WORLD63_POP_HOUSEHOLD_ACTIVE:scope.mode,WORLD63_POP_HOUSEHOLD_UID:uid};
  async function call(body,actor=uid,override={}){
    // A new gateway per request emulates a reload or a second client.
    const handler=createProtectedHouseholdPilot({enabled:true,authorize:()=>actor});
    const req=new Request(origin+householdExperiencePath,{headers:{origin,'X-Xile-Map-Mode':'national-63',
      'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
    const r=await handler(req,{...env,...override});
    assert.match(r.headers.get('Cache-Control'),/no-store/);
    return {...await r.json(),status:r.status};
  }
  const state=()=>db.prepare(`SELECT
      (SELECT deposit FROM bank_accounts WHERE user_id=(SELECT actor FROM household_trial_meta)) AS deposit,
      (SELECT count(*) FROM society_receipts WHERE delta=-18 AND json_extract(command,'$.type')='shop') AS charges,
      (SELECT count(*) FROM society_receipts) AS receipts,
      json_extract(body,'$.stock') AS stock,json_extract(body,'$.cash') AS cash FROM society_entities
      WHERE kind='firms' AND entity_id=(SELECT CAST(json_extract(body,'$.firm') AS TEXT) FROM society_entities
       WHERE kind='people' AND entity_id=(SELECT actor FROM household_trial_meta))`).first();
  assert.equal((await call(null,randomUUID())).status,404);
  assert.equal((await call(null,uid,{XILE_DB:db})).status,404);
  assert.equal((await call(null,uid,{POP_HOUSEHOLD_PILOT_DB:old})).status,404);
  const before=await state();
  assert.equal(before.deposit,24);
  assert.equal(before.charges,0);
  let current=await call(),charge;
  assert.equal(current.status,200);
  assert.equal(current.formal,false);
  assert.equal(current.next,'counter');
  assert.equal(current.paidIncomeToday,12);
  assert.equal(current.paidForFoodToday,0);
  for(let version=37;version<46;version++){
    assert.equal(current.version,version);
    const action={operation:current.next,requestId:randomUUID(),expectedVersion:version,
      expectedHouseholdRevision:current.householdRevision,expectedLifecycleRevision:current.lifecycleRevision};
    if(current.next==='checkout'){
      const competing={...action,requestId:randomUUID()};
      const race=await Promise.all([call(action),call(competing)]);
      assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
      charge=race[0].ok?action:competing;
      const again=await call(charge);
      assert.equal(again.replayed,true);
      assert.equal(again.version,version+1);
      assert.equal((await call({...charge,expectedLifecycleRevision:charge.expectedLifecycleRevision+1})).status,409);
    }else{
      const result=await call(action);
      assert.equal(result.status,200,result.code);
      assert.equal(result.version,version+1);
      assert.equal(result.replayed,false);
    }
    current=await call();
    assert.equal(current.status,200);
    assert.equal(current.formal,false);
    assert.equal(current.version,version+1);
  }
  assert.equal(current.next,null);
  assert.equal(current.mealConsumedToday,true);
  assert.equal(current.energy,95);
  assert.equal(current.paidForFoodToday,18);
  assert.equal((await call(charge)).replayed,true);
  const after=await state();
  assert.deepEqual(after,{deposit:6,charges:1,receipts:46,stock:before.stock-1,cash:before.cash+18});
  assert.equal(before.deposit+before.cash,after.deposit+after.cash);
  return {version:current.version,uniqueCharge:after.charges,earned:12,spent:18,energy:current.energy,competingWrites:2};
}

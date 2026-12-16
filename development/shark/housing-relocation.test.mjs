import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
import {applyIsolatedHousing} from './housing-relocation.mjs';

const placements=new Map([450,451,452].map(unit=>[unit,{
  ok:true,status:'candidate',canWrite:false,geoVersion:'XL-GEO-1.0-rc1',
  cityId:'YD-QL-04',districtId:'YD-QL-04-D01',buildingId:'test-building-'+unit,
  placeRevision:1,sourcePlotId:'test-plot-'+unit
}]));
const at=(worldMs=0,paused=false)=>Response.json({worldMs,paused,rate:50,revision:1});
const balances=db=>db.prepare('SELECT * FROM bank_accounts ORDER BY user_id').all();
const snapshot=db=>['society_world','society_entities','society_receipts','bank_accounts']
  .map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());

async function fixture(t,other=false) {
  const dir=mkdtempSync(join(tmpdir(),'xile-housing-')),path=join(dir,'world.sqlite'),opened=[];
  t.after(()=>{for(const env of opened)if(env.db.isOpen)env.db.close();rmSync(dir,{recursive:true,force:true})});
  const open=()=>{const env=sandbox(path);env.WORLD_CLOCK.fetch=()=>at();opened.push(env);return env;};
  const env=open(),{id:principal}=await guest(env.db),{id:tenant}=await guest(env.db);
  const second=other?(await guest(env.db)).id:null;
  await processWorld(env,tenant,{type:'lease',unit:450,request:'legacy-lease-450'});
  if(second) await processWorld(env,second,{type:'lease',unit:452,request:'legacy-lease-452'});
  const provider={
    authorize:req=>req.principal===principal,
    readPlacement:unit=>placements.get(unit)
  };
  const run=(e,req,p=provider,actor=principal)=>applyIsolatedHousing(e,actor,req,p);
  const before=(await readState(env.XILE_DB)).state;
  assert.equal(before.candidateHousingBindings,undefined);
  assert.equal(before.people[tenant].lease.unit,450);
  for(const unit of second?[450,451,452]:[450,451])
    assert.equal((await run(env,{action:'bind',requestId:'bind-unit-'+unit,unit})).ok,true);
  const {until}=before.people[tenant].lease;
  const move={action:'move',requestId:'move-unit-451',tenant,unit:451,from:450,until};
  return {env,open,run,provider,principal,tenant,second,move};
}

test('associations survive reopening, move retains expiry, and replay does not move or charge twice',async t=>{
  const f=await fixture(t),original=balances(f.env.db);f.env.db.close();
  const reopened=f.open(),before=await readState(reopened.XILE_DB);
  assert.equal(before.state.candidateHousingBindings[450].buildingId,'test-building-450');
  assert.equal(before.state.people[f.tenant].lease.unit,450);
  const moved=await f.run(reopened,f.move);
  assert.deepEqual(moved,{ok:true,replay:false,version:before.version+1});
  reopened.db.close();
  const again=f.open(),state=await readState(again.XILE_DB);
  assert.equal(state.state.people[f.tenant].lease.unit,451);
  assert.equal(state.state.people[f.tenant].lease.until,f.move.until);
  assert.equal(state.state.candidateHousingBindings[450].buildingId,'test-building-450');
  assert.deepEqual(balances(again.db),original);
  assert.equal(again.db.prepare('SELECT delta FROM society_receipts WHERE request_id=?').get(f.move.requestId).delta,0);
  const after=snapshot(again.db);
  assert.deepEqual(await f.run(again,f.move),{ok:true,replay:true,version:moved.version});
  assert.equal((await f.run(again,{...f.move,unit:452})).code,'request-id-reused');
  assert.deepEqual(snapshot(again.db),after);
});

test('a write failure rolls back the lease and receipt through reopen; retry succeeds',async t=>{
  const f=await fixture(t),before=snapshot(f.env.db);
  f.env.db.exec(`CREATE TEMP TRIGGER housing_final_failure BEFORE INSERT ON society_world
   WHEN EXISTS (SELECT 1 FROM society_receipts WHERE request_id='move-unit-451')
     AND EXISTS (SELECT 1 FROM society_entities WHERE kind='people' AND json_extract(body,'$.lease.unit')=451)
   BEGIN SELECT RAISE(ABORT,'housing-injected-save-failure'); END`);
  await assert.rejects(f.run(f.env,f.move),/housing-injected-save-failure/);
  assert.deepEqual(snapshot(f.env.db),before);f.env.db.close();
  const e=f.open();
  assert.deepEqual(snapshot(e.db),before);
  assert.equal((await f.run(e,f.move)).ok,true);
});

test('old Place revision, missing consent, non-isolated caller and clock pause leave state untouched',async t=>{
  const f=await fixture(t),before=snapshot(f.env.db);
  assert.equal((await f.run(f.env,f.move,{...f.provider,readPlacement:u=>({...placements.get(u),placeRevision:2})})).code,'stale-or-missing-unit-binding');
  assert.equal((await f.run(f.env,f.move,f.provider,f.tenant)).code,'not-authorized');
  assert.equal((await f.run({...f.env,SOCIETY:'enabled'},f.move)).code,'isolation-required');
  f.env.WORLD_CLOCK.fetch=()=>at(0,true);
  assert.equal((await f.run(f.env,f.move)).code,'world-paused');
  assert.deepEqual(snapshot(f.env.db),before);
});

test('two save connections cannot both claim the same destination',async t=>{
  const f=await fixture(t,true),b=f.open(),accounts=balances(f.env.db);
  const second={...f.move,requestId:'move-unit-other',tenant:f.second,from:452};
  const both=await Promise.all([f.run(f.env,f.move),f.run(b,second)]);
  assert.equal(both.filter(x=>x.ok).length,1);
  assert.equal(both.find(x=>!x.ok).code,'destination-occupied');
  const {state}=await readState(b.XILE_DB);
  assert.equal(Object.values(state.people).filter(x=>x.lease?.unit===451).length,1);
  assert.deepEqual(balances(b.db),accounts);
});

test('pause during asynchronous placement lookup still prevents the transaction',async t=>{
  const f=await fixture(t),before=snapshot(f.env.db);
  const provider={...f.provider,async readPlacement(unit){
    f.env.WORLD_CLOCK.fetch=()=>at(0,true);
    return placements.get(unit);
  }};
  assert.equal((await f.run(f.env,f.move,provider)).code,'world-paused');
  assert.deepEqual(snapshot(f.env.db),before);
});

test('a different physical building cannot silently replace a persisted binding',async t=>{
  const f=await fixture(t),before=snapshot(f.env.db);
  const provider={...f.provider,readPlacement:u=>({...placements.get(u),buildingId:'not-the-same-building'})};
  assert.equal((await f.run(f.env,{action:'bind',requestId:'bind-conflicting',unit:450},provider)).code,'unit-bind-conflict');
  assert.deepEqual(snapshot(f.env.db),before);
});

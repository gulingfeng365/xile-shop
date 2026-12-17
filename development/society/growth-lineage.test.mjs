import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {processWorld,hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {initializeIsolatedArchive,archiveWorldRelay} from '../freedom/shark/event-archive.mjs';
import {profileAt,saveProfile} from '../../site/city2d-avatar.js';

const year=365*86400000;
const profile={age:17,height:165,gender:'男',build:1,hair:0,outfit:1};

test('A young character grows on world years and a cosmetic save preserves the birthday',()=>{
 const p={};
 const check=(ok,message)=>assert.ok(ok,message);
 saveProfile(p,profile,2*year,check);
 assert.equal(profileAt(p.avatar,3*year-1).age,17);
 assert.equal(profileAt(p.avatar,3*year).age,18);
 assert.equal(profileAt(p.avatar,3*year).height,170);
 const update={...profileAt(p.avatar,3.5*year),outfit:2};
 saveProfile(p,update,3.5*year,check);
 assert.equal(profileAt(p.avatar,4*year-1).age,18);
 assert.equal(profileAt(p.avatar,4*year).age,19);
 assert.equal(profileAt(p.avatar,4*year).height,170);
});

for(const heir of [0,'new']){
 test('Stored succession '+heir+' awaits the player and preserves account ownership across replay',async t=>{
  const e=sandbox();t.after(()=>e.db.close());
  e.SOCIETY_WORLD_EVENTS='isolated';
  const a=await guest(e.db,1250), b=await guest(e.db,888);
  let now=0,paused=false;
  e.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
  await processWorld(e,a.id,{type:'avatar',request:'setup-avatar',...profile});
  const versioned=await readState(e.XILE_DB),s=versioned.state,p=s.people[a.id];
  p.incident={number:111,stage:'dead'};
  p.health=0;p.bag[6]=3;p.caravan={plate:'杏·00028'};
  p.vitals={natural:12};p.swimming={trained:true};p.lakeExposure={exposure:55};
  p.durableGear={'gear:1':{durability:8,maxDurability:20}};
  s.firms[6].owner=a.id;s.firms[6].debt=550;
  const version=versioned.version+1;
  e.XILE_DB.batch([
   e.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','test-lineage-fixture','fixture',0,version,now),
   ...writeState(e.XILE_DB,s,version,versioned.previous)
  ]);
  now+=14400000;
  await processWorld(e);
  const storedBefore=(await readState(e.XILE_DB)).state;
  assert.equal(storedBefore.people[a.id].incident.stage,'dead');
  assert.equal(storedBefore.people[a.id].generation??1,1);
  const pick={type:'continueLife',stage:'dead',number:111,heir,name:'青叶',request:'test-lineage-succession'};
  assert.deepEqual((await processWorld(e,a.id)).lineageHistory,[]);
  assert.deepEqual((await processWorld(e,b.id)).lineageHistory,[]);
  paused=true;
  await assert.rejects(processWorld(e,a.id,pick),/暂停/);
  paused=false;
  e.db.exec("CREATE TEMP TRIGGER fail_successor BEFORE INSERT ON society_receipts WHEN NEW.request_id='test-lineage-succession' BEGIN SELECT RAISE(ABORT,'save-failed'); END");
  await assert.rejects(processWorld(e,a.id,pick),/save-failed/);
  assert.equal((await processWorld(e,a.id)).life.generation,1);
  assert.deepEqual((await processWorld(e,a.id)).lineageHistory,[]);
  e.db.exec('DROP TRIGGER fail_successor');
  const receipt=await processWorld(e,a.id,pick);
  assert.equal(receipt.life.generation,2);
  assert.equal(receipt.life.report,undefined);
  assert.equal(receipt.account.deposit,1250);
  const replay=await processWorld(e,a.id,pick);
  assert.equal(replay.replay,true);
  assert.equal(replay.life.generation,2);
  assert.equal(replay.life.record.length,1);
  const expected=[{fromGeneration:1,generation:2,worldMs:now,method:heir==='new'?'new':'relative'}];
  assert.deepEqual(replay.lineageHistory,expected);
  assert.deepEqual((await processWorld(e,b.id)).lineageHistory,[]);
  const first=(await readState(e.XILE_DB)).state.worldEventRelay.events[0];
  assert.equal(first.kind,'life.succeeded');
  assert.deepEqual(first.data,{fromGeneration:1,generation:2,method:expected[0].method});
  assert.equal((await initializeIsolatedArchive(e)).ok,true);
  assert.equal((await archiveWorldRelay(e,first.sequence)).ok,true);
  assert.deepEqual((await processWorld(e,a.id)).lineageHistory,expected);
  assert.deepEqual((await processWorld(e,b.id)).lineageHistory,[]);
  e.SOCIETY_WORLD_EVENTS=undefined;
  assert.equal((await processWorld(e,a.id)).lineageHistory,undefined);
  await assert.rejects(processWorld(e,a.id,{...pick,request:'test-lineage-succession-again'}));
  const storedAfter=(await readState(e.XILE_DB)).state;
  assert.equal(storedAfter.firms[6].owner,a.id);
  assert.equal(storedAfter.firms[6].debt,550);
  assert.equal(storedAfter.people[a.id].bag[6],3);
  assert.equal(storedAfter.people[a.id].health,100);
  assert.deepEqual(storedAfter.people[a.id].durableGear,{'gear:1':{durability:8,maxDurability:20}});
  for(const key of ['vitals','structuredInjuries','swimming','lakeExposure','serverDrive'])
   assert.equal(storedAfter.people[a.id][key],undefined);
  assert.equal(storedAfter.people[a.id].caravan.plate,'杏·00028');
  assert.equal(e.db.prepare('SELECT COUNT(*) AS n FROM users').get().n,2);
  assert.equal(e.db.prepare('SELECT user_id FROM sessions WHERE token_hash=?').get(await hash(a.token)).user_id,a.id);
  assert.equal(e.db.prepare('SELECT COUNT(*) AS n FROM bank_accounts').get().n,2);
  assert.equal(e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(b.id).deposit,888);
 })
}

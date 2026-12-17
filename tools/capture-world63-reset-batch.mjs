// Prepare and prove one paused v1 -> v2 map-only reset. Never uses live bindings.
import {writeFileSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
const raw=Number(process.argv[2]),output=process.argv[3];
assert.ok(process.env.CITY_NATIONAL==='1'&&Number.isSafeInteger(raw)&&raw>=0&&output);
const initial='national-initial-world.formal.v1',next='national-initial-world.formal.v2',kind='initial-national-world';
const state=create(raw),profile=JSON.stringify(newBlankPlayer());
assert.equal(state.firms.length,756);assert.equal(state.npcs.length,3780);assert.deepEqual(Object.keys(state.people),[]);
const bind={prepare:sql=>({bind:(...params)=>({sql,params})})};
const proof=`EXISTS (SELECT 1 FROM society_world WHERE singleton=1 AND version=1
                 AND json_extract(body,'$.format')=2 AND json_extract(body,'$.now')=CAST(? AS INTEGER))
 AND EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND request_id=? AND command=? AND delta=0 AND version=1 AND world_ms=CAST(? AS INTEGER))
 AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor<>'' OR delta<>0 OR request_id<>?)
 AND NOT EXISTS(SELECT 1 FROM society_presence)
 AND NOT EXISTS(SELECT 1 FROM society_outfits)
 AND NOT EXISTS(SELECT 1 FROM society_entities WHERE kind NOT IN ('firms','npcs','people'))`;
const reset=[
 {sql:`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
        VALUES('',?,?,0,2,CASE WHEN (${proof}) THEN ? ELSE NULL END)`,params:[next,kind,raw,initial,kind,raw,initial,raw]},
 {sql:"UPDATE society_entities SET revision=0,body=? WHERE kind='people'",params:[profile]},
 ...writeState(bind,state,2)
];
function fixture(changed=false){
 const db=new DatabaseSync(':memory:');
 for(const path of ['schema','migrations/youdan-bank','migrations/city2d-society'])
  db.exec(readFileSync(new URL('../database/'+path+'.sql',import.meta.url),'utf8'));
 db.prepare("INSERT INTO society_receipts VALUES('',?,?,0,1,?)").run(initial,kind,raw);
 for(const {sql,params} of writeState(bind,state,1))db.prepare(sql).run(...params);
 db.prepare("INSERT INTO users VALUES('fixture-new','fixture','','',100,'')").run();
 db.prepare("INSERT INTO bank_accounts VALUES('fixture-new',52,'demo',0,'')").run();
 db.prepare("INSERT INTO society_entities VALUES('people','fixture-new',0,?)").run(JSON.stringify({...newBlankPlayer(),bag:{6:7}}));
 if(changed)db.prepare("UPDATE society_world SET version=2 WHERE singleton=1").run();
 return db;
}
function transact(db){
 db.exec('BEGIN IMMEDIATE');
 try{for(const {sql,params} of reset)db.prepare(sql).run(...params.map(String));db.exec('COMMIT');}
 catch(error){db.exec('ROLLBACK');throw error}
}
const good=fixture();transact(good);
assert.equal(good.prepare('SELECT version FROM society_world').get().version,2);
assert.equal(good.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id='fixture-new'").get().body,profile);
assert.equal(good.prepare("SELECT balance FROM users WHERE id='fixture-new'").get().balance,100);
assert.equal(good.prepare("SELECT deposit FROM bank_accounts WHERE user_id='fixture-new'").get().deposit,52);
assert.equal(good.prepare("SELECT count(*) AS n FROM society_receipts WHERE delta=0 AND command=?").get(kind).n,2);
assert.equal(good.prepare("SELECT count(*) AS n FROM society_entities WHERE kind='firms'").get().n,756);
assert.throws(()=>transact(good));good.close();
const racing=fixture(true);assert.throws(()=>transact(racing));
assert.equal(JSON.parse(racing.prepare("SELECT body FROM society_entities WHERE kind='people'").get().body).bag[6],7);racing.close();
writeFileSync(output,JSON.stringify(reset));
console.log(JSON.stringify({statements:reset.length,worldVersion:2,seedWorldMs:raw,unchangedFixtureBank:52,unchangedFixtureWallet:100,firms:756,detailedNpcRows:3780}));

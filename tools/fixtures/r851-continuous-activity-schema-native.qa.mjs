// Native schema-only replay: use authorized schema JSON and exact original
// #1021 SQL files at fa189dd2; do not load actual character/asset records.
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const rows=JSON.parse(readFileSync(process.argv[2],'utf8')),queue=readFileSync(process.argv[3],'utf8'),directory=readFileSync(process.argv[4],'utf8');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=OFF');
for(const row of rows)try{db.exec(row.sql)}catch(e){throw Error('OLD DDL '+row.name+' '+e.message)}
const snapshot=()=>db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY name").all();
const before=snapshot(),oldMap=new Map(before.map(x=>[x.name,x]));assert.equal(before.length,rows.length);assert.equal(before.filter(x=>x.name.includes('activity_queue')).length,0);
db.exec(queue);db.exec(directory);const after=snapshot(),newObjects=after.filter(x=>!oldMap.has(x.name));
assert.equal(newObjects.filter(x=>x.type==='table').length,4);assert.equal(newObjects.filter(x=>x.type==='index').length,9);assert.equal(newObjects.filter(x=>x.type==='trigger').length,17);
assert.deepEqual(after.filter(x=>oldMap.has(x.name)),before);
for(const t of newObjects.filter(x=>x.type==='table'))assert.equal(db.prepare('SELECT count(*) n FROM '+t.name).get().n,0);
db.exec("PRAGMA foreign_keys=ON");
const targets=['world63_pop_activity_tick_v1','world63_pop_activity_queue_job_v1','world63_pop_activity_queue_slot_v1','world63_pop_activity_queue_claim_v1','world63_pop_activity_queue_claim_outcome_v1'];
for(const name of targets){const cols=db.prepare("PRAGMA table_info('"+name+"')").all();const q="EXPLAIN INSERT INTO "+name+" VALUES("+cols.map(()=>"?").join(",")+")";try{const v=db.prepare(q).all(...cols.map(()=>null));assert.ok(v.length>0)}catch(e){throw Error('trigger prepare '+name+' '+e.message)}}
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);console.log('PASS '+before.length+' real current original schema objects byte-preserved; '+newObjects.length+' additive objects (4 tables, 9 indexes, 17 triggers), all empty; trigger EXPLAIN paths '+targets.length+'; FK check zero');

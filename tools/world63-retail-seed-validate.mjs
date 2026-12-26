// Disposable SQLite exact seed replay; never access production.
import {DatabaseSync} from 'node:sqlite';import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const seed=JSON.parse(readFileSync(new URL('../development/society/world63-occupation-retail-initial.json',import.meta.url),'utf8')),db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const q of seed.schema)db.exec(q);
const statements=[];
for(const name of ['pop_pilot_meta','pop_pilot_identity_proofs','pop_pilot_identity_records','pop_pilot_identity_receipts','pop_pilot_economy_head','pop_pilot_duty_head','pop_pilot_retail_unit','pop_pilot_retail_customer'])for(const r of seed.rows[name]){
 const row=name==='pop_pilot_duty_head'?{...r,world_version:r.world_version-1,scene_rev:r.scene_rev-1}:r;
 const sql='INSERT INTO '+name+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')',args=Object.values(row);db.prepare(sql).run(...args);statements.push({sql,args});
}
const hash=x=>createHash('sha256').update(x).digest('hex'),tables={};
for(const [name,rows] of Object.entries(seed.rows)){const actual=db.prepare('SELECT * FROM '+name).all();assert.deepEqual(JSON.parse(JSON.stringify(actual)),rows);tables[name]={rows:rows.length,sha256:hash(JSON.stringify(rows))}}
assert.equal(tables.pop_pilot_duty_receipt.rows,0);assert.equal(tables.pop_pilot_economy_receipts.rows,0);assert.equal(tables.pop_pilot_scene_receipts.rows,0);assert.equal(tables.pop_pilot_retail_actions.rows,0);
const capture={pilotId:seed.pilotId,epoch:seed.epoch,mode:seed.mode,schema:seed.schema,statements,tables,sha256:hash(JSON.stringify(tables)),formal:false};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(capture));
console.log(JSON.stringify({schema:seed.schema.length,tables:Object.keys(tables).length,seedStatements:statements.length,aggregateSha256:capture.sha256}));

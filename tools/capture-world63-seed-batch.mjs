import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
const [raw,rev,out]=process.argv.slice(2);
const worldMs=Number(raw),revision=Number(rev);
assert.ok(Number.isSafeInteger(worldMs)&&Number.isSafeInteger(revision)&&out);
const memory=new DatabaseSync(':memory:');
for(const relative of ['../database/schema.sql','../database/migrations/youdan-bank.sql','../database/migrations/city2d-society.sql'])
 memory.exec(readFileSync(new URL(relative,import.meta.url),'utf8'));
const capture=[];
const db={prepare(sql){return {bind(...params){return {sql,params,first(){return memory.prepare(sql).get(...params)}}},first(){return memory.prepare(sql).get()}}},
 async batch(entries){
  memory.exec('BEGIN IMMEDIATE');
  try{
   for(const item of entries){memory.prepare(item.sql).run(...item.params);capture.push(item)}
   memory.exec('COMMIT')
  }catch(e){memory.exec('ROLLBACK');console.error(e.message);throw e}
 }};
const actual=await initializePausedNationalWorld({
 SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:db,
 WORLD_CLOCK:{fetch:async()=>Response.json({worldMs,revision,paused:true,rate:0})}
},{worldMs,revision});
assert.equal(actual.ok,true,JSON.stringify(actual));
const head=memory.prepare('SELECT version,json_extract(body,\'$.now\') AS now,json_extract(body,\'$.format\') AS format FROM society_world').get();
assert.equal(head.version,1);assert.equal(head.now,worldMs);assert.equal(head.format,2);
assert.equal(memory.prepare("SELECT count(*) AS n FROM society_entities WHERE kind='firms'").get().n,756);
assert.equal(memory.prepare("SELECT count(*) AS n FROM users").get().n,0);
assert.equal(memory.prepare("SELECT count(*) AS n FROM society_entities WHERE kind='people'").get().n,0);
assert.equal(memory.prepare("SELECT command FROM society_receipts WHERE actor=''").get().command,'initial-national-world');
assert.equal(capture[0].params[0],'national-initial-world.formal.v1');
assert.ok(capture.every(x=>x.sql.startsWith('INSERT')&&x.sql.length<100000&&x.params.length<100));
writeFileSync(out,JSON.stringify(capture));
console.log(JSON.stringify({statements:capture.length,worldMs,revision,simulatedFirms:actual.simulatedFirms,detailedNpcs:actual.initialNpcDetail,syntheticAccounts:0}));
memory.close();

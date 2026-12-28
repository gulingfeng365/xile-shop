// Schema-only reproduction. Supply an independently approved, exact
// sqlite_schema metadata array (type/name/sql, no rows), and #1311 exact
// core + parked SQL files. Never opens or writes a production database.
// CITY_NATIONAL=1 node tools/fixtures/r852-family-1413-joint-schema-native.mjs schema.json region.sql parked.sql
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {prepareFamilyAssembly,verifyFamilyInstallation,familySchemaReview} from '../../development/society/world63-family-mobility-assembly.mjs';
const before=JSON.parse(readFileSync(process.argv[2],'utf8'));
const region=[3,4].map(i=>readFileSync(process.argv[i],'utf8'));
assert.equal(before.length,474);
assert.ok(before.every(row=>typeof row.sql==='string'&&['table','index','view','trigger'].includes(row.type)&&typeof row.name==='string'&& !row.name.startsWith('sqlite_')));
const db=new DatabaseSync(':memory:');
try{
 db.exec('PRAGMA foreign_keys=ON');
 for(const type of ['table','index','view','trigger'])for(const row of before.filter(r=>r.type===type))db.exec(row.sql);
 const inspect=()=>db.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 const old=inspect();assert.equal(old.length,474);
 const adapter={prepare(sql){return {
  bind(...args){return {all:async()=>({results:db.prepare(sql).all(...args)}),first:async()=>db.prepare(sql).get(...args)}},
  all:async()=>({results:db.prepare(sql).all()}),first:async()=>db.prepare(sql).get()
 }}};
 const previous=await prepareFamilyAssembly(adapter,familySchemaReview);
 assert.equal(previous?.code,'prerequisites');assert.equal(previous.missing.length,10);
 db.exec('BEGIN');for(const sql of region)db.exec(sql);db.exec('COMMIT');
 const regionCount=inspect().length;assert.equal(regionCount-old.length,43);
 const plan=await prepareFamilyAssembly(adapter,familySchemaReview);
 assert.equal(plan?.ok,true);assert.equal(plan.statements.length,242);
 assert.deepEqual(plan.expected,{objects:225,sha256:'a14d2118a2e9ae417c233129de75c6da2fdfe52a8fca25ab8c6550f253ac5e7d'});
 db.exec('BEGIN');
 try{for(const [sql,...args]of plan.statements)db.prepare(sql).run(...args);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 assert.equal(await verifyFamilyInstallation(adapter,plan.expected,familySchemaReview),true);
 assert.equal(inspect().length-regionCount,185);
 assert.equal((await prepareFamilyAssembly(adapter,familySchemaReview))?.ok,false);
 console.log(JSON.stringify({originalObjects:old.length,regionAdded:43,plannedStatements:plan.statements.length,installation:plan.expected,verified:true,familyNetObjects:185,repeatRejected:true,productionWrite:0,officialAccepted:false}));
}finally{db.close()}

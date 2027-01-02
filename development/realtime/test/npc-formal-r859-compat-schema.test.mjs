// Schema-only native compilation proof. Supply the exact owner-observed
// schema-only JSON as R859_MOTION_SCHEMA; never include operational rows.
import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {prepareR859NpcRoutineMotionMigration,r859ActualMotionGuardSHA} from '../src/npc-formal-r859-motion-compat.mjs';
test('R859 exact current guard narrow compatibility and reversible schema compilation',{skip:!process.env.R859_MOTION_SCHEMA},()=>{
 const rows=JSON.parse(readFileSync(process.env.R859_MOTION_SCHEMA,'utf8')),db=new DatabaseSync(':memory:');
 return (async()=>{try{for(const x of rows.filter(x=>x.type==='table'))db.exec(x.sql);for(const x of rows.filter(x=>x.type==='trigger'))db.exec(x.sql);
 const sha=s=>createHash('sha256').update(s).digest('hex'),guard=db.prepare("SELECT sql FROM sqlite_master WHERE name='world63_formal_motion_guard'").get().sql;assert.equal(sha(guard),r859ActualMotionGuardSHA);
 const text=readFileSync(new URL('../../society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').replace(/^\s*--.*$/gm,''),starts=[...text.matchAll(/^CREATE (?:TABLE|TRIGGER|INDEX) /gm)].map(x=>x.index),legacy=starts.map((x,i)=>text.slice(x,starts[i+1]??text.length).trim()).find(x=>x.startsWith('CREATE TRIGGER world63_formal_motion_guard '));assert.ok(legacy);
 const initial=db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger'").all(),insert='INSERT INTO world63_formal_motion_receipts VALUES('+Array(19).fill('?').join(',')+')',before=db.prepare('EXPLAIN '+insert).all(...Array(19).fill(null));
 const c=await prepareR859NpcRoutineMotionMigration({actualGuard:guard,legacyGuard:legacy,verifiedActualGuardSHA256:sha(guard),verifiedLegacyGuardSHA256:sha(legacy)});for(const s of c.statements)db.exec(s);db.exec(readFileSync(new URL('../src/npc-formal-life-action-candidate.sql',import.meta.url),'utf8'));
 const after=db.prepare('EXPLAIN '+insert).all(...Array(19).fill(null));for(const x of initial.filter(x=>x.name!=='world63_formal_motion_guard'))assert.equal(db.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(x.name).sql,x.sql);assert.ok(after.length>before.length);
 for(const s of c.rollbackStatements)db.exec(s);for(const x of initial)assert.equal(db.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(x.name).sql,x.sql);assert.equal(db.prepare('EXPLAIN '+insert).all(...Array(19).fill(null)).length,before.length);
 }finally{db.close()}})()
});

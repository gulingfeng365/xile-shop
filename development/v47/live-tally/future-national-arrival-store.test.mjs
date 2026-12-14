
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createPrivateArrivalD1} from './future-national-arrival-store.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');db.exec(readFileSync(new URL('./future-national-arrival-store.sql',import.meta.url),'utf8'));
const adapter={prepare(sql){const st=db.prepare(sql);return {bind:(...a)=>({first:async()=>st.get(...a),run:async()=>{st.run(...a);return {success:true};}})}} ,async batch(items){db.exec('BEGIN');try{const r=[];for(const s of items)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}};
const s=createPrivateArrivalD1(adapter), key={id:'example-poll',part:0,planDigest:'a'.repeat(64),crosswalkRoot:'b'.repeat(64)};
const fixture={id:key.id,part:0,clock:'wall',total:2,rows:[{station:'s1',registered:1,frontier:[]},{station:'s2',registered:1,frontier:[]}]};
assert.equal(await s.readStation(key,'s1'),null);
await s.put(key,fixture);await s.put(key,{...fixture,rows:[...fixture.rows].reverse()});
assert.equal(await s.has(key),true);
assert.deepEqual((await s.readStation(key,'s2')).row,fixture.rows[1]);
assert.equal((await s.readStation(key,'s3')).row,null);
await assert.rejects(s.put(key,{...fixture,total:1}),/conflict/);
assert.throws(()=>db.prepare('DELETE FROM xile_private_arrival_part').run(),/immutable/);
console.log('Indexed SQLite checkpoint replay, lookup and immutability: OK');

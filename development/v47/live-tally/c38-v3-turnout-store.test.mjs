
import assert from 'node:assert/strict';import test from 'node:test';
import {readFileSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import {stationIdsV3} from './official-national-station-v3.mjs';import {createV3TurnoutBlockStore} from './c38-v3-turnout-store.mjs';
test('all station keys, indexed retrieval, immutability and repeated same proof',async()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 db.exec(readFileSync(new URL('./c38-v3-turnout-store.sql',import.meta.url),'utf8'));
 const tool={prepare(sql){const s=db.prepare(sql);return {bind:(...a)=>({first:async()=>s.get(...a),all:async()=>({success:true,results:s.all(...a)}),run:async()=>{s.run(...a);return {success:true};}})}} ,async batch(items){db.exec('BEGIN');try{const out=[];for(const i of items)out.push(await i.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}};
 const storage=createV3TurnoutBlockStore(tool);
 const st=stationIdsV3(), k={electionId:'c38-ref-00000000-0000-0000-0000-000000000001',manifest:'a'.repeat(64),planDigest:'b'.repeat(64)};
 const rows=st.map(station=>({station,registered:21,frontier:[]}));
 const x={...k,part:0,rollRoot:'c'.repeat(64),rows};
 const y={...k,part:1,rollRoot:'d'.repeat(64),rows:rows.slice(0,1000)};
 await storage.commitPart(x);await storage.commitPart(y);
 assert.equal((await storage.commitPart({...x,rows:[...rows].reverse()})).replayed,true);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_c38_v3_turnout_part').get().n,2);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM xile_c38_v3_turnout_block WHERE part=0').get().n,130);
 const tail=await storage.getStationThroughParts({...k,station:st[2079]});
 assert.deepEqual(tail.map(x=>x.frontier?.station??null),[st[2079],null]);
 const head=await storage.getStationThroughParts({...k,station:st[0]});
 assert.deepEqual(head.map(x=>x.frontier?.station??null),[st[0],st[0]]);
 await assert.rejects(storage.commitPart({...x,rollRoot:'e'.repeat(64)}),/conflicting/);
 await assert.rejects(storage.getStationThroughParts({...k,station:'national-online'}),/physical/);
 assert.throws(()=>db.exec("UPDATE xile_c38_v3_turnout_part SET roll_root='x'"),/immutable/);
});
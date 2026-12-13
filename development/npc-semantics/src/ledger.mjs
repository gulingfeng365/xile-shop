import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {computeNpcBallots,result} from './count.mjs';
const token=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function openLedger(path){
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
 CREATE TABLE IF NOT EXISTS pilot_referendum(
    id TEXT PRIMARY KEY, digest TEXT NOT NULL, closes_ms INTEGER NOT NULL,
    snapshot TEXT NOT NULL CHECK(json_valid(snapshot)), CHECK(json_type(snapshot,'$.rows')='array'),
    CHECK(json_array_length(snapshot,'$.rows')=150));
 CREATE TRIGGER IF NOT EXISTS immutable_pilot_update BEFORE UPDATE ON pilot_referendum BEGIN SELECT RAISE(ABORT,'immutable pilot'); END;
 CREATE TRIGGER IF NOT EXISTS immutable_pilot_delete BEFORE DELETE ON pilot_referendum BEGIN SELECT RAISE(ABORT,'immutable pilot'); END;`);
 return {
  publish(raw,meaning,closesAt,now=Date.now()){
   if(!Number.isSafeInteger(closesAt)||closesAt<=now)throw Error('invalid cutoff');
   const pool=computeNpcBallots(raw,meaning),digest=token({pool,closesAt});
   db.prepare('INSERT INTO pilot_referendum VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING').run(pool.input.id,digest,closesAt,JSON.stringify(pool));
   const row=db.prepare('SELECT digest FROM pilot_referendum WHERE id=?').get(pool.input.id);
   if(row?.digest!==digest)throw Error('immutable interpretation conflict');
   return digest;
  },
  get(id,players,now=Date.now()){
   const row=db.prepare('SELECT closes_ms,snapshot FROM pilot_referendum WHERE id=?').get(id);
   if(!row)throw Error('NPC tally not ready');
   const snap=JSON.parse(row.snapshot);
   return result(snap,players,now<row.closes_ms);
  },
  close(){db.close();}
 };
}

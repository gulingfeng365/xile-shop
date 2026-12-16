// Offline logical snapshots. Never attach a writable source or replace a file.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {closeSync,openSync,realpathSync,rmSync,statSync} from 'node:fs';
import {dirname} from 'node:path';
import {restore} from '../site/city2d-build-migrate.js';

function requireSafe(ok){
 if(!ok)throw new Error('仅支持 /tmp/build-* 隔离目录中的有效试玩档案及可信摘要');
}
function snapshot(file){
 const path=realpathSync(file);
 requireSafe(/^\/tmp\/build-[^/]+\/[^/]+\.sqlite$/.test(path)&&statSync(path).isFile());
 const db=new DatabaseSync(path,{readOnly:true});
 try{
  db.exec('PRAGMA trusted_schema=OFF; BEGIN');
  requireSafe(db.prepare('PRAGMA integrity_check').get().integrity_check==='ok');
  requireSafe(db.prepare("SELECT COUNT(*) AS n FROM sqlite_schema WHERE type='table' AND name IN ('trial_build','trial_assets')").get().n===2);
  const rows=db.prepare('SELECT unit, revision, diff FROM trial_build ORDER BY unit').all();
  const assets=db.prepare('SELECT id, actor, sold FROM trial_assets ORDER BY id').all();
  requireSafe(rows.length<=1);
  const unit='home:1:101',row=rows[0];
  if(row)requireSafe(row.unit===unit&&Number.isSafeInteger(row.revision)&&row.revision>0&&typeof row.diff==='string');
  const diff=row?JSON.parse(row.diff):null;
  if(row)requireSafe(JSON.stringify(diff)===row.diff);
  restore(unit,diff,assets);
  const digest=createHash('sha256').update(JSON.stringify([rows,assets])).digest('hex');
  return {rows,assets,digest};
 }finally{db.close()}
}

export function archive(action,source,digest,destination){
 requireSafe(['backup','verify','rollback'].includes(action));
 const data=snapshot(source);
 if(action!=='backup')requireSafe(data.digest===digest);
 if(action==='verify')return data.digest;
 requireSafe(/^\/tmp\/build-[^/]+\/[^/]+\.sqlite$/.test(destination)&&realpathSync(dirname(destination))===dirname(destination));
 closeSync(openSync(destination,'wx',0o600));
 try{
  const db=new DatabaseSync(destination);
  try{
   db.exec('BEGIN; CREATE TABLE trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT); CREATE TABLE trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER)');
   for(const {unit,revision,diff} of data.rows)db.prepare('INSERT INTO trial_build VALUES(?,?,?)').run(unit,revision,diff);
   const add=db.prepare('INSERT INTO trial_assets VALUES(?,?,?)');
   for(const {id,actor,sold} of data.assets)add.run(id,actor,sold);
   db.exec('COMMIT');
  }finally{db.close()}
  requireSafe(snapshot(destination).digest===data.digest);
  return data.digest;
 }catch(error){rmSync(destination,{force:true});throw error}
}
if(import.meta.main){
 const [action,source,arg,dest]=process.argv.slice(2);
 console.log(archive(action,source,arg,action==='backup'?arg:dest));
}

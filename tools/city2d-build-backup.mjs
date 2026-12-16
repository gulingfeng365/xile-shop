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
  const links=db.prepare("SELECT 1 FROM sqlite_schema WHERE name='trial_asset_units' AND type='table'").get()
   ?db.prepare('SELECT id,unit FROM trial_asset_units ORDER BY id').all():[];
  const primary='home:1:101',second='home:1:102';
  const units=new Map(rows.map(row=>[row.unit,row]));
  requireSafe(units.size===rows.length&&rows.every(row=>[primary,second].includes(row.unit)));
  const ids=new Set(assets.map(a=>a.id)),locations=new Map();
  requireSafe(ids.size===assets.length);
  for(const {id,unit} of links){
   requireSafe(ids.has(id)&&!locations.has(id)&&unit===second&&units.has(unit));
   locations.set(id,unit);
  }
  for(const unit of [primary,second]){
   const row=units.get(unit);
   if(row)requireSafe(Number.isSafeInteger(row.revision)&&row.revision>0&&typeof row.diff==='string');
   const diff=row?JSON.parse(row.diff):null;
   if(row)requireSafe(JSON.stringify(diff)===row.diff);
   restore(unit,diff,assets.filter(a=>(locations.get(a.id)??primary)===unit));
  }
  // Keep the exact historic digest for single-unit archives.
  const digest=createHash('sha256').update(JSON.stringify(links.length?[rows,assets,links]:[rows,assets])).digest('hex');
  return {rows,assets,links,digest};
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
   if(data.links.length){
    db.exec('CREATE TABLE trial_asset_units(id TEXT PRIMARY KEY REFERENCES trial_assets(id),unit TEXT NOT NULL)');
    const link=db.prepare('INSERT INTO trial_asset_units VALUES(?,?)');
    for(const {id,unit} of data.links)link.run(id,unit);
   }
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

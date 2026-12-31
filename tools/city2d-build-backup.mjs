import {templateBody} from '../development/society/build-templates.mjs';
// Offline logical snapshots. Never attach a writable source or replace a file.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {closeSync,openSync,realpathSync,rmSync,statSync} from 'node:fs';
import {dirname} from 'node:path';
import {restore} from '../site/city2d-build-migrate.js';

import {restoreSuite,suiteUnit} from '../development/society/build-site.mjs';
import {plotError} from '../site/city2d-build-plot-model.js';

function requireSafe(ok){
 if(!ok)throw new Error('仅支持 /tmp/build-* 隔离目录中的有效试玩档案及可信摘要');
}
// Keep the last shell for every former floor, including removed buildings.
// A later construction on the same parcel must use a fresh building ID.
function history(blueprints){
 const buildings=new Map(),plots=new Map();
 for(const {plot,revision,building,actor,op,plan} of blueprints){
  const prev=plots.get(plot);
  requireSafe(typeof plot==='string'&&plot&&typeof actor==='string'&&actor&&
   typeof building==='string'&&suiteUnit.test('site:'+building+':1')&&
   Number.isSafeInteger(revision)&&revision===(prev?.revision??0)+1);
  if(op==='construct'){
   requireSafe(!buildings.has(building)&&(!prev||prev.op==='remove'));
   buildings.set(building,{actor,floors:[]});
  }else{
   requireSafe((op==='remodel'||op==='remove')&&prev&&prev.op!=='remove'&&
    prev.building===building&&prev.actor===actor);
  }
  const record=buildings.get(building);
  if(op==='remove'){
   requireSafe(plan===null);
   record.count=0;
  }else{
   requireSafe(typeof plan==='string');
   const shell=JSON.parse(plan);
   requireSafe(JSON.stringify(shell)===plan&&!plotError(shell));
   record.count=shell.floors.length;
   for(let i=0;i<record.count;i++)record.floors[i]=shell;
  }
  plots.set(plot,{revision,building,actor,op});
 }
 return buildings;
}
function snapshot(file){
 const path=realpathSync(file);
 requireSafe(/^\/tmp\/build-[^/]+\/[^/]+\.sqlite$/.test(path)&&statSync(path).isFile());
 const db=new DatabaseSync(path,{readOnly:true});
 try{
  db.exec('PRAGMA trusted_schema=OFF; BEGIN');
  const tables=new Set(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(r=>r.name));
  const homes=tables.has('trial_build'),mapped=tables.has('trial_asset_units'),sites=tables.has('trial_blueprints');
  requireSafe((homes||sites)&&homes===tables.has('trial_assets')&&(!mapped||homes));
  const rows=homes?db.prepare('SELECT unit, revision, diff FROM trial_build ORDER BY unit').all():[];
  const assets=homes?db.prepare('SELECT id, actor, sold FROM trial_assets ORDER BY id').all():[];
  const links=mapped?db.prepare('SELECT id,unit FROM trial_asset_units ORDER BY id').all():[];
  const blueprints=sites?db.prepare('SELECT plot,revision,building,actor,op,plan FROM trial_blueprints ORDER BY plot,revision').all():[];
  for(const row of blueprints)row.plan=templateBody(db,row.plan);
  const buildings=history(blueprints);
  const primary='home:1:101',second='home:1:102';
  const units=new Map(rows.map(row=>[row.unit,row]));
  requireSafe(units.size===rows.length);
  const ids=new Set(assets.map(a=>a.id)),locations=new Map(),groups=new Map();
  requireSafe(ids.size===assets.length);
  for(const {id,unit} of links){
   requireSafe(ids.has(id)&&!locations.has(id)&&unit!==primary&&units.has(unit));
   locations.set(id,unit);
  }
  for(const asset of assets){
   const unit=locations.get(asset.id)??primary;
   if(!groups.has(unit))groups.set(unit,[]);
   groups.get(unit).push(asset);
  }
  for(const unit of new Set([primary,second,...units.keys()])){
   const row=units.get(unit),owned=groups.get(unit)??[];
   if(row)requireSafe(Number.isSafeInteger(row.revision)&&row.revision>0&&typeof row.diff==='string');
   const diff=row?JSON.parse(row.diff):null;
   if(row)requireSafe(JSON.stringify(diff)===row.diff);
   if(unit===primary||unit===second){
    restore(unit,diff,owned);
    continue;
   }
   const match=suiteUnit.exec(unit);
   requireSafe(match);
   const building=buildings.get(match[1]),index=Number(match[2])-1;
   requireSafe(building?.floors[index]&&owned.every(a=>a.actor===building.actor));
   if(index>=building.count)requireSafe(diff===null&&owned.every(a=>a.sold===1));
   restoreSuite(building.floors[index],index,diff,owned);
  }
  // Keep the exact historic digests when no construction history is present.
  const payload=blueprints.length?[rows,assets,links,blueprints]:links.length?[rows,assets,links]:[rows,assets];
  const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return {homes,mapped,sites,rows,assets,links,blueprints,digest};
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
   db.exec('BEGIN');
   if(data.homes){
    db.exec('CREATE TABLE trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT); CREATE TABLE trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER)');
    const save=db.prepare('INSERT INTO trial_build VALUES(?,?,?)');
    for(const {unit,revision,diff} of data.rows)save.run(unit,revision,diff);
    const add=db.prepare('INSERT INTO trial_assets VALUES(?,?,?)');
    for(const {id,actor,sold} of data.assets)add.run(id,actor,sold);
   }
   if(data.mapped){
    db.exec('CREATE TABLE trial_asset_units(id TEXT PRIMARY KEY REFERENCES trial_assets(id),unit TEXT NOT NULL); CREATE INDEX trial_asset_by_unit ON trial_asset_units(unit)');
    const link=db.prepare('INSERT INTO trial_asset_units VALUES(?,?)');
    for(const {id,unit} of data.links)link.run(id,unit);
   }
   if(data.sites){
    db.exec('CREATE TABLE trial_blueprints(plot TEXT,revision INTEGER,building TEXT,actor TEXT,op TEXT,plan TEXT,PRIMARY KEY(plot,revision))');
    const add=db.prepare('INSERT INTO trial_blueprints VALUES(?,?,?,?,?,?)');
    for(const {plot,revision,building,actor,op,plan} of data.blueprints)add.run(plot,revision,building,actor,op,plan);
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

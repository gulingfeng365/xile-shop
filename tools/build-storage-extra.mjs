import {storeTemplate,templateDDL} from '../development/society/build-templates.mjs';
// Measure the incremental table and index bytes omitted from the original v1
// benchmark. No receipts, trial_assets or trial_build rows are counted twice.
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {plotTemplate,plotError} from '../site/city2d-build-plot-model.js';

const sql=name=>readFileSync(new URL('../development/society/build-'+name+'.mjs',import.meta.url),'utf8');
const ddl=[...sql('site').matchAll(/CREATE (?:TABLE|INDEX) IF NOT EXISTS trial_blueprints[^']+/g),
 ...sql('preview').matchAll(/CREATE (?:TABLE|INDEX) IF NOT EXISTS trial_asset_(?:units|by_unit)[^']+/g)]
 .map(match=>match[0]).join(';');
assert.equal(ddl.split(';').length,4);
const dir=mkdtempSync(tmpdir()+'/build-extra-'),path=dir+'/extra.db';
const db=new DatabaseSync(path),results=[];
const id=key=>{
 const s=createHash('sha256').update(key).digest('hex');
 return [s.slice(0,8),s.slice(8,12),'4'+s.slice(13,16),'b'+s.slice(17,20),s.slice(20,32)].join('-')
};
try{
 // This model isolates marginal pages. The referenced trial_assets lives in
 // the other benchmark. Do not disable referential integrity in game code.
 db.exec('PRAGMA page_size=4096; PRAGMA foreign_keys=OFF; PRAGMA journal_mode=DELETE;'+ddl);
 const insert=db.prepare('INSERT INTO trial_blueprints VALUES(?,1,?,?,?,?)');
 const link=db.prepare('INSERT INTO trial_asset_units VALUES(?,?)');
 const plan=plotTemplate(),upper=structuredClone(plan.floors[0]);
 upper.fixtures=upper.fixtures.filter(f=>f.kind!=='entry');
 upper.facade='mint';plan.floors.push(upper);
 assert.equal(plotError(plan),'');
 const body=JSON.stringify(plan);
 const stored=process.argv.includes('--inline')?body:storeTemplate(db,plan);
 let n=0;
 for(const count of [100,1000,10000,100000]){
  db.exec('BEGIN');
  for(;n<count;n++){
   const building=id('building'+n);
   insert.run('road-'+(100000000+n),building,'user:'+id('owner'+n),'construct',stored);
   link.run(id('item'+n),'site:'+building+':2')
  }
  db.exec('COMMIT');
  const pages=Object.fromEntries(db.prepare('SELECT name,sum(pgsize) AS bytes FROM dbstat GROUP BY name').all().map(r=>[r.name,r.bytes]));
  const sqlite=statSync(path).size;
  assert.equal(Object.values(pages).reduce((a,b)=>a+b,0),sqlite);
  assert.equal(db.prepare('SELECT count(*) AS n FROM trial_asset_units').get().n,count);
  results.push({count,blueprintJsonBytes:Buffer.byteLength(body)*count,sqlite,pages})
 }
 console.log(JSON.stringify({node:process.version,ddl,templateDDL:stored===body?null:templateDDL,results},null,2))
}finally{db.close();rmSync(dir,{recursive:true,force:true})}

import {storeTemplate} from '../development/society/build-templates.mjs';
import {plotTemplate} from '../site/city2d-build-plot-model.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {makeRegistry,v1,restore} from '../site/city2d-build-migrate.js';
import {archive} from './city2d-build-backup.mjs';

const unit='home:1:101',base=v1.generate(unit);
const id='12345678-1234-4123-8123-123456789abc';
const assets=[{id,actor:'sandbox',sold:0},{id:id.replace('1','2'),actor:'sandbox',sold:1}];
const plan=v1.generate(unit);
plan.walls.pop();
plan.items.push({id,kind:'chair',x:490,y:350,r:1,stored:false});
plan.items[0].stored=true;
plan.floor=2;
plan.labels['30_90']='休息室';
const diff=v1.delta(unit,plan);
const ids=Object.fromEntries([...base.items,...base.walls].map(o=>[o.id,'future_'+o.id]));
const inverse=Object.fromEntries(Object.entries(ids).map(([a,b])=>[b,a]));

// Test-only alternate namespace with a shifted default. No runtime registration.
function rename(plan,names,v){
 const map=o=>({...o,id:names[o.id]??o.id});
 return {...plan,v,items:plan.items.map(map),walls:plan.walls.map(map)};
}
const fixture={
 version:99,
 generate:unit=>({...rename(v1.generate(unit),ids,99),paper:3}),
 validate:p=>v1.validate(rename(p,inverse,1)),
 delta:(unit,p)=>({v:99,plan:p}),
 decode:(unit,d)=>d.plan
};

test('frozen v1 source and strict registry',()=>{
 const source=readFileSync(new URL('../site/city2d-build-model.js',import.meta.url));
 assert.equal(createHash('sha256').update(source).digest('hex'),'d32d3671b1160b8e7a438e634df19f8ba88bb9a7901461a9721c6c9676d45150');
 assert.deepEqual(restore(unit,null,[]),base);
 assert.deepEqual(restore(unit,diff,assets),plan);
 assert.throws(()=>makeRegistry(v1,v1),/重复/);
 assert.throws(()=>restore(unit,{v:99}),/版本/);
 assert.throws(()=>restore(unit,{...diff,ignored:1}),/异常/);
 assert.throws(()=>restore(unit,{...diff,items:[...diff.items,...diff.items]}),/重复/);
 assert.throws(()=>restore(unit,{v:1,items:[['bed']]}),/模板/);
 assert.throws(()=>restore(unit,diff,[]),/登记/);
 assert.throws(()=>restore(unit,null,assets),/丢失/);
 assert.throws(()=>restore(unit,diff,[{...assets[0],sold:1}]),/重现/);
});
test('upgrade and downgrade keep edits, purchased UUIDs and removed walls',()=>{
 const registry=makeRegistry(v1,fixture);
 const next=registry.remap(unit,diff,assets,1,99,ids);
 assert.deepEqual(next.plan,rename(plan,ids,99));
 assert.deepEqual(registry.remap(unit,next,assets,99,1,inverse),diff);
 assert.throws(()=>registry.remap(unit,diff,assets,1,99,{...ids,w2:ids.w1}),/重号/);
 assert.throws(()=>registry.remap(unit,diff,assets,1,99,{}),/映射/);
 const collision={...diff,walls:[...diff.walls,[ids.w2,580,90,435,true,240]]};
 assert.throws(()=>registry.remap(unit,collision,assets,1,99,ids),/冲突/);
});
test('SQLite read-only snapshot, isolated rollback and tamper detection',t=>{
 const dir=mkdtempSync('/tmp/build-migration-');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const source=dir+'/source.sqlite',backup=dir+'/backup.sqlite',copy=dir+'/rollback.sqlite';
 const db=new DatabaseSync(source);
 db.exec('CREATE TABLE trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT); CREATE TABLE trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER); CREATE TABLE sessions(secret TEXT)');
 db.prepare('INSERT INTO trial_build VALUES(?,?,?)').run(unit,8,JSON.stringify(diff));
 for(const asset of assets)db.prepare('INSERT INTO trial_assets VALUES(?,?,?)').run(asset.id,asset.actor,asset.sold);
 db.close();
 const before=readFileSync(source);
 const digest=archive('backup',source,null,backup);
 const legacy=[[{unit,revision:8,diff:JSON.stringify(diff)}],assets];
 assert.equal(digest,createHash('sha256').update(JSON.stringify(legacy)).digest('hex'));
 assert.equal(archive('verify',backup,digest),digest);
 assert.equal(archive('rollback',backup,digest,copy),digest);
 assert.throws(()=>archive('rollback',backup,digest,source),/EEXIST/);
 const changed=new DatabaseSync(copy);
 assert.equal(changed.prepare("SELECT name FROM sqlite_schema WHERE name='sessions'").get(),undefined);
 changed.exec('UPDATE trial_build SET revision=9');
 changed.close();
 assert.throws(()=>archive('verify',copy,digest),/摘要/);
 assert.deepEqual(readFileSync(source),before);
});
test('two-home archive retains active and sold mappings, rejects missing homes or orphan IDs',t=>{
 const dir=mkdtempSync('/tmp/build-multi-');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const source=dir+'/source.sqlite',backup=dir+'/backup.sqlite',copy=dir+'/rollback.sqlite';
 const db=new DatabaseSync(source),second='home:1:102';
 db.exec('CREATE TABLE trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT); CREATE TABLE trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER); CREATE TABLE trial_asset_units(id TEXT PRIMARY KEY, unit TEXT)');
 db.prepare('INSERT INTO trial_build VALUES(?,?,?)').run(unit,8,JSON.stringify(diff));
 const other=v1.generate(second);
 const otherId=crypto.randomUUID(),soldId=crypto.randomUUID();
 other.items.push({id:otherId,kind:'lamp',x:100,y:100,r:0,stored:true});
 db.prepare('INSERT INTO trial_build VALUES(?,?,?)').run(second,2,JSON.stringify(v1.delta(second,other)));
 for(const a of assets)db.prepare('INSERT INTO trial_assets VALUES(?,?,?)').run(a.id,a.actor,a.sold);
 for(const id of [otherId,soldId]){
  db.prepare('INSERT INTO trial_assets VALUES(?,?,?)').run(id,'sandbox',Number(id===soldId));
  db.prepare('INSERT INTO trial_asset_units VALUES(?,?)').run(id,second);
 }
 db.close();
 const digest=archive('backup',source,null,backup);
 assert.equal(archive('rollback',backup,digest,copy),digest);
 const changed=new DatabaseSync(copy);
 const legacy=['trial_build','trial_assets','trial_asset_units'].map(table=>changed.prepare('SELECT * FROM '+table+' ORDER BY 1').all());
 assert.equal(digest,createHash('sha256').update(JSON.stringify(legacy)).digest('hex'));
 assert.equal(changed.prepare('SELECT COUNT(*) AS n FROM trial_build').get().n,2);
 assert.equal(changed.prepare('SELECT COUNT(*) AS n FROM trial_asset_units').get().n,2);
 // Simulate a damaged source that did not enforce foreign keys.
 changed.exec('PRAGMA foreign_keys=OFF');
 changed.prepare('DELETE FROM trial_asset_units WHERE id=?').run(soldId);
 assert.throws(()=>archive('verify',copy,digest),/摘要/);
 changed.prepare('INSERT INTO trial_asset_units VALUES(?,?)').run(soldId,second);
 changed.exec("INSERT INTO trial_asset_units VALUES('fake','home:1:102')");
 assert.throws(()=>archive('backup',copy,null,dir+'/bad.sqlite'));
 changed.exec("DELETE FROM trial_asset_units WHERE id='fake'; DELETE FROM trial_build WHERE unit='home:1:102'");
 assert.throws(()=>archive('backup',copy,null,dir+'/missing.sqlite'));
 changed.close()
});

test('building-only archive, retired floors, reconstruction and mixed-unit rollback',t=>{
 const dir=mkdtempSync('/tmp/build-suites-');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const source=dir+'/source.sqlite',backup=dir+'/backup.sqlite',copy=dir+'/rollback.sqlite';
 const db=new DatabaseSync(source);
 t.after(()=>db.close());
 db.exec('CREATE TABLE trial_blueprints(plot TEXT,revision INTEGER,building TEXT,actor TEXT,op TEXT,plan TEXT,PRIMARY KEY(plot,revision))');
 const old=crypto.randomUUID(),current=crypto.randomUUID();
 const plan=plotTemplate(),upper=structuredClone(plan.floors[0]);
 upper.fixtures=upper.fixtures.filter(f=>f.kind!=='entry');
 plan.floors.push(upper);
 const add=db.prepare("INSERT INTO trial_blueprints VALUES('road-42',?,?,'sandbox',?,?)");
 add.run(1,old,'construct',JSON.stringify(plan));
 add.run(2,old,'remodel',JSON.stringify(plotTemplate()));
 add.run(3,old,'remove',null);
 add.run(4,current,'construct',JSON.stringify(plan));
 const plain=dir+'/plain.sqlite';
 const hash=archive('backup',source,null,plain);
 assert.equal(archive('verify',plain,hash),hash);
 db.exec('CREATE TABLE trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT); CREATE TABLE trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER); CREATE TABLE trial_asset_units(id TEXT PRIMARY KEY, unit TEXT)');
 const active='site:'+current+':2',retired='site:'+old+':2';
 const save=db.prepare('INSERT INTO trial_build VALUES(?,?,?)');
 save.run(unit,1,'{"v":1,"floor":1}');
 save.run('home:1:102',2,'null');
 save.run(retired,4,'null');
 save.run('site:'+current+':1',5,'{"v":1,"floor":2}');
 save.run(active,6,JSON.stringify({v:1,items:[{id,kind:'chair',x:490,y:350,r:1,stored:true}]}));
 for(const a of assets){
  db.prepare('INSERT INTO trial_assets VALUES(?,?,?)').run(a.id,a.actor,a.sold);
  db.prepare('INSERT INTO trial_asset_units VALUES(?,?)').run(a.id,a.sold?retired:active);
 }
 const before=readFileSync(source),digest=archive('backup',source,null,backup);
 assert.equal(archive('rollback',backup,digest,copy),digest);
 assert.deepEqual(readFileSync(source),before);
 const restored=new DatabaseSync(copy,{readOnly:true});
 for(const table of ['trial_build','trial_assets','trial_asset_units','trial_blueprints']){
  const query='SELECT * FROM '+table+' ORDER BY 1,2';
  assert.deepEqual(restored.prepare(query).all(),db.prepare(query).all());
 }
 restored.close();
 const first=db.prepare('SELECT plan FROM trial_blueprints WHERE revision=1').get();
 const ref=storeTemplate(db,JSON.parse(first.plan));
 db.prepare('UPDATE trial_blueprints SET plan=? WHERE revision=1').run(ref);
 assert.equal(archive('backup',source,null,dir+'/mixed.sqlite'),digest);
 db.prepare("UPDATE trial_templates SET body='{}'").run();
 assert.throws(()=>archive('verify',source,digest));
 db.prepare('UPDATE trial_blueprints SET plan=? WHERE revision=1').run(first.plan);
 function reject(sql,...params){
  db.prepare(sql).run(...params);
  const file=dir+'/bad.sqlite';
  assert.throws(()=>archive('backup',source,null,file));
 }
 reject('UPDATE trial_build SET diff=? WHERE unit=?','{"v":1,"floor":2}',retired);
 db.prepare("UPDATE trial_build SET diff='null' WHERE unit=?").run(retired);
 reject('UPDATE trial_assets SET actor=? WHERE id=?','intruder',id);
 db.prepare("UPDATE trial_assets SET actor='sandbox' WHERE id=?").run(id);
 reject('UPDATE trial_asset_units SET unit=? WHERE id=?',retired,id);
 db.prepare('UPDATE trial_asset_units SET unit=? WHERE id=?').run(active,id);
 reject('UPDATE trial_blueprints SET plan=? WHERE revision=1',JSON.stringify({...plan,version:99}));
 db.prepare('UPDATE trial_blueprints SET plan=? WHERE revision=1').run(JSON.stringify(plan));
 reject('UPDATE trial_build SET diff=? WHERE unit=?','{"v":99,"floor":1}',active);
 assert.equal(archive('verify',copy,digest),digest);
});

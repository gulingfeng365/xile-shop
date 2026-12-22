import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {originSchema} from '../development/society/origin-reservation.mjs';
import {enrollmentSchema} from '../development/society/origin-enrollment.mjs';
import {enrollWithInventory} from '../development/society/origin-inventory.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {seats} from '../site/city2d-nation-data.js';
import {national} from '../site/city2d-grid.js';

if(!isMainThread){
 const {path,actor}=workerData;
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(world,0,()=>{});
 const db=new DatabaseSync(path,{timeout:5000});
 const form={revision:0,choice:{state:seats[0].state,city:0,ward:0},
  attributes:{fitness:8,agility:4,learning:6,craft:6,social:6,presence:6}};
 parentPort.postMessage('ready');
 await once(parentPort,'message');
 const result=enrollWithInventory(db,world,actor,form,()=>({at:100,people:[],vehicles:[],complete:true}),()=>100);
 db.close();
 parentPort.postMessage(result);
}else test('independent WAL writers retain both households, replay once and never charge twins before consent',{skip:!national,timeout:30000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'xile-units-')),path=join(dir,'test.sqlite');
 const db=new DatabaseSync(path);
 const workers=[];
 t.after(async()=>{await Promise.all(workers.map(w=>w.terminate()));db.close();rmSync(dir,{recursive:true,force:true})});
 db.exec('PRAGMA journal_mode=WAL;'+originSchema+enrollmentSchema+`
  CREATE TABLE society_world(singleton PRIMARY KEY,version,body);
  CREATE TABLE society_entities(kind,entity_id PRIMARY KEY,revision,body);
  INSERT INTO society_world VALUES(1,15,'{"tick":10,"format":2}');
  INSERT INTO preview_origins VALUES
   ('a',3,0,1,NULL,NULL,NULL),('b',3,0,1,NULL,NULL,NULL),
   ('c',3,0,1,NULL,NULL,NULL),('d',3,0,1,NULL,NULL,NULL);
  INSERT INTO preview_birth_groups VALUES ('c','twins'),('d','twins');`);
 for(const actor of ['a','b','a','c','d'])workers.push(new Worker(new URL(import.meta.url),{workerData:{path,actor}}));
 await Promise.all(workers.map(w=>once(w,'message')));
 const [a,b,replay,c,d]=await Promise.all(workers.map(async w=>{
  const response=once(w,'message');w.postMessage('go');return (await response)[0]
 }));
 assert.deepEqual(a,replay);
 assert.notEqual(c.pending,d.pending);
 assert.notEqual(a.origin.home,b.origin.home);
 const rows=db.prepare("SELECT points,json_extract(origin,'$.home') home FROM preview_origins ORDER BY actor").all();
 assert.ok(rows.every(r=>r.points===0&&r.home));
 assert.equal(rows[2].home,rows[3].home);
 assert.equal(new Set(rows.map(r=>r.home)).size,3);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM preview_character_stats').get().n,4)
});

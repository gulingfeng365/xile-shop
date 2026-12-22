import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {originSchema} from '../development/society/origin-reservation.mjs';
import {originSceneClear,reserveSceneOrigin} from '../development/society/origin-scene.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {seats} from '../site/city2d-nation-data.js';
import {national} from '../site/city2d-grid.js';

const origin={x:0,y:0};
const vehicle={x:0,y:0,angle:0,level:'surface',shape:'sedan'};
const frame={at:100,complete:true,people:[],vehicles:[]};
const clear=(vehicles=[],people=[])=>originSceneClear(origin,{...frame,vehicles,people},120);
test('pedestrian distance includes the projected segment',()=>{
 assert.equal(clear([],[{x:32,y:0}]),true);
 assert.equal(clear([],[{x:31,y:0}]),false);
 assert.equal(clear([],[{x:-60,y:1,next:{x:55,y:0}}]),false)
});
test('use body dimensions, vehicle heading and projected motion',()=>{
 assert.equal(clear([{...vehicle,bus:true,y:90,angle:Math.PI/2}]),false);
 assert.equal(clear([{...vehicle,bus:true,y:90}]),true);
 assert.equal(clear([{...vehicle,x:160,next:{x:-160,y:0,angle:0}}]),false);
 assert.equal(clear([{...vehicle,next:{x:160,y:0,angle:0}}]),false);
 assert.equal(clear([{...vehicle,level:'underpass'}]),true);
 assert.equal(clear([{...vehicle,level:'underpass',next:vehicle}]),false)
});
test('reject incomplete, stale, future and malformed observations',()=>{
 for(const s of [{at:101},{at:-151},{complete:false},{vehicles:null},{people:[{}]},
  {vehicles:[{...vehicle,angle:NaN}]},{vehicles:[{...vehicle,level:null}]}])
  assert.throws(()=>originSceneClear(origin,{...frame,...s},100))
});
test('recheck movement before debit and move new actors to another safe site',{skip:!national},t=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(originSchema);
 db.exec("INSERT INTO preview_origins VALUES ('a',4,0,1,NULL,NULL,NULL)");
 const choice={state:seats[0].state,city:0,ward:0};
 const attempt=read=>reserveSceneOrigin(db,world,'a',choice,read,()=>120);
 const first=attempt(()=>frame);
 db.exec("UPDATE preview_origins SET points=4,fresh=1,x=NULL,y=NULL,origin=NULL WHERE actor='a'");
 const blocked={...frame,vehicles:[{...vehicle,x:first.x,y:first.y}]};
 let calls=0;
 assert.throws(()=>attempt(()=>++calls===1?frame:blocked),/占用/);
 assert.throws(()=>attempt(()=>({...frame,complete:false})),/现场/);
 const read=()=>db.prepare('SELECT * FROM preview_origins').get();
 assert.equal(read().points,4);assert.equal(read().origin,null);
 const alternate=attempt(()=>blocked);
 assert.ok(originSceneClear(alternate,blocked,120));
 assert.equal(read().points,1);
 assert.deepEqual(attempt(()=>{throw Error('should not query')}),alternate)
});

import {reserveBirthCohort} from '../development/society/origin-scene.mjs';
test('registered triplets commit together and retry without changing any position or balance',{skip:!national},t=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(originSchema);
 db.exec(`INSERT INTO preview_origins VALUES
  ('a',4,0,1,NULL,NULL,NULL),('b',3,1,1,NULL,NULL,NULL),
  ('c',2,2,1,NULL,NULL,NULL),('d',4,3,1,NULL,NULL,NULL);
  INSERT INTO preview_birth_groups VALUES ('a','same'),('b','same'),('c','same')`);
 const choice={state:seats[0].state,city:0,ward:0};
 const run=(actor,read=()=>frame)=>reserveBirthCohort(db,world,actor,choice,read,()=>120);
 const all=()=>db.prepare('SELECT * FROM preview_origins ORDER BY actor').all();
 const before=all();
 assert.throws(()=>run('d'),/同胎登记/);
 assert.throws(()=>run('b'),/点数不足/);
 assert.deepEqual(all(),before);
 db.exec("UPDATE preview_origins SET points=3 WHERE actor='c'");
 const ready=all();
 let calls=0;
 assert.throws(()=>run('a',()=>++calls>2?{...frame,complete:false}:frame),/现场/);
 assert.deepEqual(all(),ready);
 const settled=run('c');
 assert.deepEqual(settled.map(r=>r.actor),['a','b','c']);
 assert.equal(new Set(settled.map(r=>r.point.home)).size,1);
 assert.equal(new Set(settled.map(r=>[r.point.x,r.point.y].join())).size,3);
 assert.deepEqual(all().map(r=>r.points),[1,0,0,4]);
 db.exec("UPDATE preview_origins SET x=10,y=20 WHERE actor='b'");
 const moved=all();
 assert.deepEqual(run('a',()=>{throw Error('unexpected scene read')}),settled);
 assert.deepEqual(all(),moved)
});

import {originSites} from '../development/society/origin-preview.mjs';
test('skip a doorway with room for only one person and recheck the first sibling at commit',{skip:!national},t=>{
 const world=region(simulate(0));
 world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(originSchema);
 db.exec(`INSERT INTO preview_origins VALUES
  ('a',3,0,1,NULL,NULL,NULL),('b',3,19,1,NULL,NULL,NULL);
  INSERT INTO preview_birth_groups VALUES ('a','pair'),('b','pair')`);
 const choice={state:seats[0].state,city:0,ward:0};
 const first=originSites(world,0).next().value,people=[];
 for(const p of originSites(world,0)){
  if(p.door!==first.door)break;
  if(Math.abs(p.x-first.x)>=32&&!people.some(q=>q.x===p.x))people.push({x:p.x,y:p.y})
 }
 const scene={...frame,people};
 assert.ok(originSceneClear(first,scene,120));
 const records=()=>db.prepare('SELECT * FROM preview_origins ORDER BY actor').all();
 const run=read=>reserveBirthCohort(db,world,'b',choice,read,()=>120);
 const before=records();
 assert.throws(()=>run(()=>{
  const [a,b]=records();
  return b.origin?{...frame,people:[{x:a.x,y:a.y}]}:scene
 }),/占用/);
 assert.deepEqual(records(),before);
 const [{point:a},{point:b}]=run(()=>scene);
 assert.notEqual(a.door,first.door);
 assert.equal(a.home,b.home);
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=32);
 assert.deepEqual(records().map(r=>r.points),[0,0])
});

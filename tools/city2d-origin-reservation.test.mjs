import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {originSites} from "../development/society/origin-preview.mjs";
import {originSchema,reserveOrigin} from '../development/society/origin-reservation.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {seats} from '../site/city2d-nation-data.js';
import {national} from '../site/city2d-grid.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const choice={state:seats[0].state,city:0,ward:0};
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'origin-'));
 const file=join(dir,'test.db'),a=new DatabaseSync(file),b=new DatabaseSync(file);
 t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
 a.exec(originSchema);
 a.exec(`INSERT INTO preview_origins VALUES ('a',4,0,1,NULL,NULL,NULL),
  ('b',4,0,1,NULL,NULL,NULL),('old',4,0,0,20,30,NULL)`);
 return {a,b,read:id=>a.prepare('SELECT * FROM preview_origins WHERE actor=?').get(id)}
}
const run=(db,id,clear=()=>true)=>reserveOrigin(db,world,id,choice,clear);
const check=(name,fn)=>test(name,{skip:!national},fn);
check('two connections race for the same sidewalk and reselect safely',t=>{
 const {a,b,read}=fixture(t);
 let other;
 const p=run(a,'a',()=>{other??=run(b,'b');return true});
 assert.ok(Math.hypot(p.x-other.x,p.y-other.y)>=32);
 for(const id of ['a','b'])assert.equal(read(id).points,1);
});
check('two submissions for the same character debit once and replay after movement',t=>{
 const {a,b,read}=fixture(t);let other;
 const p=run(a,'a',()=>{other??=run(b,'a');return true});
 assert.deepEqual(p,other);assert.equal(read('a').points,1);
 a.exec("UPDATE preview_origins SET x=50,y=60 WHERE actor='a'");
 assert.deepEqual(run(b,'a',()=>false),p);assert.equal(read('a').x,50);
 const q=run(b,'b');assert.notEqual(q.home,p.home);assert.ok(Math.hypot(q.x-50,q.y-60)>=32)
});
check('an obstacle arriving before commit leaves both fields unchanged',t=>{
 const {a,read}=fixture(t);let calls=0;
 const old=read('a');
 assert.throws(()=>run(a,'a',()=>++calls===1),/占用/);
 assert.deepEqual(read('a'),old);
 assert.throws(()=>run(a,'old'),/保留/);
 assert.equal(read('old').x,20)
});
check('a concurrent budget change forces a new affordability check',t=>{
 const {a,b,read}=fixture(t);
 assert.throws(()=>run(a,'a',()=>{b.exec("UPDATE preview_origins SET points=2 WHERE actor='a'");return true}),/点数不足/);
 assert.equal(read('a').points,2);assert.equal(read('a').origin,null)
});
check('failed transaction cannot persist a partial charge',t=>{
 const {a,read}=fixture(t);const old=read('a');
 a.exec("CREATE TRIGGER fail AFTER UPDATE ON preview_origins BEGIN SELECT RAISE(ABORT,'test failure'); END");
 assert.throws(()=>run(a,'a'),/test failure/);assert.deepEqual(read('a'),old)
});

check('different addresses even when the original resident leaves the street',t=>{
 const {a,b}=fixture(t);
 const first=run(a,'a');
 a.exec("UPDATE preview_origins SET x=50,y=60 WHERE actor='a'");
 const second=run(b,'b');
 assert.equal(first.ward,second.ward);
 assert.notEqual(first.home,second.home);
 assert.equal(first.door,second.door);
 assert.equal(first.home,first.door+'#401');
 assert.equal(second.home,first.door+'#402');
});
check('only registry-confirmed multiple births share a residence, including concurrent submissions',t=>{
 const {a,b,read}=fixture(t);
 a.exec("UPDATE preview_origins SET seed=87 WHERE actor='b'");
 a.exec("INSERT INTO preview_birth_groups VALUES('a','pair'),('b','pair')");
 assert.throws(()=>reserveOrigin(a,world,'a',{...choice,birthGroup:'pair'},()=>true),/不匹配/);
 let other;
 const first=run(a,'a',()=>{other??=run(b,'b');return true});
 assert.equal(first.home,other.home);
 assert.ok(Math.hypot(first.x-other.x,first.y-other.y)>=32);
 assert.equal(read('a').points,1);
 assert.equal(read('b').points,1);
});
check('full district never takes points or falls back to an unrelated district',t=>{
 const {a,read}=fixture(t);
 const before=read('a');
 const unavailable=a.prepare('INSERT OR IGNORE INTO preview_unavailable_homes VALUES(?)');
 for(const p of originSites(world,0))unavailable.run(p.home);
 assert.throws(()=>run(a,'a'),/住宅/);
 assert.deepEqual(read('a'),before);
 a.exec('DELETE FROM preview_unavailable_homes');
 const first=run(a,'a');
 assert.ok(first.home)
});
check('address is checked again after a last-moment external reservation',t=>{
 const {a,b}=fixture(t);let blocked;
 const p=run(a,'a',q=>{
  if(!blocked){
   blocked=q.home;
   b.prepare('INSERT INTO preview_unavailable_homes VALUES(?)').run(blocked)
  }
  return true
 });
 assert.notEqual(p.home,blocked)
});

check('fill every unit before moving to the next building, without reusing a moved household',t=>{
 const {a}=fixture(t);
 const add=a.prepare('INSERT INTO preview_origins VALUES(?,4,0,1,NULL,NULL,NULL)');
 const first=run(a,'a'),seen=new Set([first.home]);
 assert.equal(first.capacity,36);
 for(let i=1;i<=first.capacity;i++){
  a.exec("UPDATE preview_origins SET x=50,y=60 WHERE origin IS NOT NULL");
  const id='new'+i;
  add.run(id);
  const p=run(a,id);
  assert.equal(seen.has(p.home),false);
  assert.equal(p.door===first.door,i<first.capacity);
  seen.add(p.home)
 }
 assert.deepEqual([...seen].slice(0,8).map(v=>v.split('#')[1]),['401','402','403','404','501','502','503','504'])
});
check('legacy unnumbered address blocks the building without changing the original save',t=>{
 const {a,read}=fixture(t);
 const old=run(a,'a');
 a.exec("UPDATE preview_origins SET origin=json_set(origin,'$.home',json_extract(origin,'$.door')) WHERE actor='a'");
 const before=read('a');
 assert.notEqual(run(a,'b').door,old.door);
 assert.deepEqual(read('a'),before)
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
 const q=run(b,'b');assert.ok(Math.hypot(q.x-p.x,q.y-p.y)>=32)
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

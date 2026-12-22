import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {originSchema} from '../development/society/origin-reservation.mjs';
import {enroll,enrollmentSchema} from '../development/society/origin-enrollment.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {seats} from '../site/city2d-nation-data.js';
import {national} from '../site/city2d-grid.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const attributes={fitness:8,agility:4,learning:6,craft:6,social:6,presence:6};
const choice={state:seats[0].state,city:0,ward:0};
const form={attributes,choice,revision:0};
const scene=()=>({at:100,people:[],vehicles:[],complete:true});
function setup(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(originSchema+enrollmentSchema);
 db.exec(`INSERT INTO preview_origins VALUES
 ('a',3,0,1,NULL,NULL,NULL),('b',3,0,1,NULL,NULL,NULL),('c',3,0,1,NULL,NULL,NULL),
 ('d',3,0,1,NULL,NULL,NULL),('old',3,0,0,0,0,NULL);
 INSERT INTO preview_birth_groups VALUES ('a','twins'),('b','twins')`);
 const run=(id,body=form,s=scene)=>enroll(db,world,id,body,s,()=>100);
 const all=table=>db.prepare('SELECT * FROM preview_'+table+' ORDER BY actor').all();
 return {db,run,all}
}
const check=(name,fn)=>test(name,{skip:!national},fn);
check('only a fresh actor can submit a valid allocation, with no home or group overrides',t=>{
 const {run,all}=setup(t);
 for(const change of [{actor:'a'},{revision:1},{choice:[]},{choice:{...choice,home:'z'}},
  {choice:{...choice,birthGroup:'twins'}},{attributes:{...attributes,fitness:9}},
  {attributes:{...attributes,agility:1,fitness:11}},{attributes:{...attributes,fee:0}}])
  assert.throws(()=>run('c',{...form,...change}));
 assert.throws(()=>run('old'),/保留/);
 assert.throws(()=>run('none'),/未登记/);
 assert.deepEqual(all('character_stats'),[]);assert.deepEqual(all('enrollment'),[])
});
check('two new unrelated actors use different units and retries cannot reroll or debit twice',t=>{
 const {run,all}=setup(t);
 const a=run('c'),b=run('d');
 assert.equal(a.origin.door,b.origin.door);assert.notEqual(a.origin.home,b.origin.home);
 assert.equal(a.points,0);assert.equal(b.points,0);
 assert.deepEqual(run('c',form,()=>assert.fail()),a);
 assert.throws(()=>run('c',{...form,choice:{}}),/不能重选/);
 assert.equal(all('character_stats').length,2)
});
check('separate sibling approvals, private stats, no partial grant, shared unit and distinct pavement',t=>{
 const {run,all}=setup(t);
 assert.deepEqual(run('b'),{pending:true});
 assert.deepEqual(all('character_stats'),[]);
 assert.throws(()=>run('a',{...form,choice:{}}),/相同/);
 assert.throws(()=>run('a',form,()=>({...scene(),complete:false})),/现场/);
 assert.deepEqual(all('character_stats'),[]);
 assert.ok(all('origins').every(r=>r.origin===null&&r.points===3));
 const other={...form,attributes:{...attributes,agility:8,fitness:4}};
 const a=run('a',other),b=run('b');
 assert.equal(a.origin.home,b.origin.home);
 assert.ok(Math.hypot(a.origin.x-b.origin.x,a.origin.y-b.origin.y)>=32);
 assert.deepEqual(all('character_stats').map(r=>r.fitness),[4,8]);
 assert.deepEqual(Object.keys(a).sort(),['origin','pending','points','revision']);
 assert.deepEqual(run('a',other),a)
});
check('random birth preserves all three points and an existing workshop record blocks overwrite',t=>{
 const {run,db,all}=setup(t);
 db.exec("INSERT INTO preview_character_stats VALUES('d',6,6,6,6,6,6,2)");
 assert.throws(()=>run('d'),/保留/);
 assert.equal(run('c',{...form,choice:{}}).points,3);
 assert.equal(all('character_stats')[1].revision,2)
});
check('cohort changes invalidate pending consents and preserve unconfirmed balances',t=>{
 const {run,db,all}=setup(t);
 assert.ok(run('a').pending);
 db.exec("INSERT INTO preview_birth_groups VALUES ('c','twins')");
 assert.ok(run('b').pending);
 assert.ok(run('c').pending);
 assert.deepEqual(all('character_stats'),[]);
 assert.ok(all('origins').every(r=>r.points===3));
 const a=run('a');
 assert.equal(a.pending,false);
 assert.equal(run('b').origin.home,a.origin.home);
 assert.equal(run('c').origin.home,a.origin.home)
});

import {enrollWithInventory,housingSnapshot} from '../development/society/origin-inventory.mjs';
import {originSites} from '../development/society/origin-preview.mjs';
import {apartment} from '../site/city2d-atlas.js';
import {streetTop} from '../site/city2d-grid.js';
import {residentialUnits} from '../site/city2d-residential-units.js';
function housing(t){
 const {db,all}=setup(t);
 db.exec(`CREATE TABLE society_world(singleton PRIMARY KEY,version,body);
 CREATE TABLE society_entities(kind,entity_id PRIMARY KEY,revision,body);
 INSERT INTO society_world VALUES(1,15,'{"tick":10,"format":2}')`);
 const add=(key,body)=>db.prepare("INSERT INTO society_entities VALUES('people',?,1,?)").run(key,JSON.stringify(body));
 const run=(id,read=scene)=>enrollWithInventory(db,world,id,form,read,()=>100);
 return {db,all,add,run}
}
check('honor existing single-account receipts and legacy entrances without changing either',t=>{
 const {db,add,run}=housing(t);
 const p=originSites(world,0,0).next().value;
 add('prior',{birthHome:{home:p.home,door:p.door,room:p.room,floor:p.floor}});
 db.prepare('INSERT INTO preview_unavailable_homes VALUES(?)').run(p.home);
 const c=run('c');
 assert.equal(c.origin.door,p.door);assert.notEqual(c.origin.home,p.home);
 add('legacy',{birthHome:{door:p.door}});
 const source=db.prepare('SELECT * FROM society_entities'),before=source.all();
 assert.notEqual(run('d').origin.door,p.door);
 assert.deepEqual(source.all(),before);
 assert.deepEqual(db.prepare('SELECT home FROM preview_unavailable_homes').all().map(r=>r.home),[p.home])
});
check('only unexpired leases and titles block numbered units, and bad room data fails closed',t=>{
 const {db,add,run,all}=housing(t);
 const a=apartment(0);
 const lot=world.at(a.i*840+420,streetTop(a.j)+280).lots.find(l=>l.plotId===a.id);
 const [first,second,third]=[...residentialUnits(lot)];
 add('owner',{homeTitle:{unit:0,city:0}});
 add('tenant',{lease:{unit:0,until:11,home:second.home}});
 add('expired',{lease:{unit:0,until:10,home:third.home}});
 assert.deepEqual(housingSnapshot(db,world).homes,new Set([first.home,second.home]));
 db.exec("UPDATE society_world SET version=16,body=json_set(body,'$.tick',11)");
 assert.deepEqual(housingSnapshot(db,world).homes,new Set([first.home]));
 add('invalid',{homeTitle:{unit:0,home:a.id+'#99904'}});
 assert.throws(()=>run('c'),/不存在/);
 assert.deepEqual(all('character_stats'),[])
});
check('revision change during a scene check rolls back all new members and preserves the first consent',t=>{
 const {db,run,all}=housing(t);
 assert.ok(run('a').pending);
 const before=all('origins');
 assert.throws(()=>run('b',()=>{db.exec('UPDATE society_world SET version=version+1');return scene()}),/发生变化/);
 assert.deepEqual(all('origins'),before);
 assert.deepEqual(all('character_stats'),[]);
 assert.equal(all('enrollment').length,1);
 assert.equal(run('b').pending,false)
});
check('an enclosing registration transaction retains control of commit and rollback',t=>{
 const {db,run,all}=housing(t);
 const before=all('origins');
 db.exec('BEGIN');
 assert.equal(run('c').pending,false);
 assert.throws(()=>run('old'),/保留/);
 assert.equal(db.isTransaction,true);
 assert.equal(all('character_stats').length,1);
 db.exec('ROLLBACK');
 assert.deepEqual(all('origins'),before);
 assert.deepEqual(all('character_stats'),[]);
 assert.equal(run('c').pending,false);
 assert.equal(db.isTransaction,false)
});

import {birthDirectory} from '../development/society/origin-inventory.mjs';
check('directory shows real floor capacity for the registered home without leaking another household',t=>{
 const {db,run}=housing(t);
 assert.equal(birthDirectory(db,world,'c'),null);
 const p=run('c').origin,layout=birthDirectory(db,world,'c');
 assert.equal(layout.capacity,p.capacity);
 const rooms=layout.floors.flatMap(f=>f.rooms);
 assert.equal(new Set(rooms).size,p.capacity);
 assert.ok(layout.floors.find(f=>f.floor===p.floor).rooms.includes(p.room));
 run('d');
 assert.deepEqual(birthDirectory(db,world,'d'),layout);
 assert.deepEqual(birthDirectory(db,world,'c'),layout);
 assert.equal(birthDirectory(db,world,'old'),null);
 db.exec("UPDATE preview_origins SET origin=json_set(origin,'$.room','99904') WHERE actor='c'");
 assert.equal(birthDirectory(db,world,'c'),null)
});

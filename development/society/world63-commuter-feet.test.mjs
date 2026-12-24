import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {create,view} from './model.mjs';
import {writeState} from './storage.mjs';
import {identity,locate,day} from '../../site/city2d-routine.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {withCivicObstacles} from './world63-civic-obstacles.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
import {createCommuterFootReader,withCommuterFeet} from './world63-commuter-feet.mjs';

const zero=day-8*3600000,at=s=>zero+s*1000,base=at(0);
async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());
 const s=create(base),epoch='national-initial-world.formal.v1';
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,base);
 let v=0;const save=async()=>env.XILE_DB.batch(writeState(env.XILE_DB,s,++v));await save();
 const key=seconds=>({epoch:epoch+':'+base,worldVersion:v,worldMs:at(seconds),motionMs:25,revision:3,vehicleId:null});
 return {env,s,save,key};
}
const ext=k=>({...k,version:17,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},
 vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[]});

test('real D1 and map: three employees leave home, follow the existing walk over a verified street segment and enter work; a fresh reader resumes at the same point',async t=>{
 const {env,s,key}=await setup(t),read=createCommuterFootReader(env.XILE_DB);
 const map=expand(region(simulate(0)),0,()=>{}),firms=view(s,'guest').firms;
 const expected=(idx,sec)=>locate(map,identity('civic-'+idx),at(sec),firms);
 for(const idx of [1,21,36]){
  const readAt=async sec=>(await read(key(sec))).pedestrians.find(b=>b.id==='civic-'+idx);
  assert.equal(await readAt(60),undefined);
  const earlier=await readAt(1200),b=await readAt(1201);
  assert.ok(b&&earlier);assert.ok(Math.hypot(b.x-earlier.x,b.y-earlier.y)>0);
  const q=expected(idx,1201);assert.equal(b.x,q.x);assert.equal(b.y,q.y);
  assert.equal(await readAt(3800),undefined);
 }
 assert.equal(await read(key(600)),null,'existing schedule on unmarked lane must not report clear');
 const k=key(1200),a=await read(k);assert.equal(a.complete,false);
 assert.deepEqual(await createCommuterFootReader(env.XILE_DB)(k),a);
 const b=a.pedestrians[0],half=b.halfWidth;
 assert.ok((await read(k,{left:b.x+half,top:b.y,right:b.x+half,bottom:b.y})).pedestrians.some(q=>q.id===b.id));
 assert.ok(!(await read(k,{left:b.x+half+1,top:b.y,right:b.x+half+1,bottom:b.y})).pedestrians.some(q=>q.id===b.id));
 assert.equal(await read(k,{left:10,right:0,top:0,bottom:0}),null);
});
test('formal epoch, stable revision, missing entity, overrides and invalid rows all fail closed',async t=>{
 const {env,s,save,key}=await setup(t),read=createCommuterFootReader(env.XILE_DB),k=key(1200);
 for(const bad of [{epoch:'wrong'},{worldVersion:9},{worldMs:base-1},{motionMs:-1},{revision:NaN}])
  assert.equal(await read({...k,...bad}),null);
 s.routines={'civic-1':{until:k.worldMs+2000,end:k.worldMs+10000,delay:2000}};await save();
 assert.equal(await read(key(1200)),null);assert.equal(await read(k),null);
 delete s.routines;s.firms[0].open=false;await save();assert.equal(await read(key(1200)),null);
 s.firms[0].open=true;s.assemblies=[{end:k.worldMs+1,volunteers:[1]}];await save();assert.equal(await read(key(1200)),null);
 s.assemblies=[];s.works={change:1};await save();assert.equal(await read(key(1200)),null);
 delete s.works;await save();assert.notEqual(await read(key(1200)),null);
 env.db.prepare("UPDATE society_entities SET revision=999 WHERE kind='npcs' AND entity_id='1'").run();
 assert.equal(await read(key(1200)),null);
 env.db.prepare("DELETE FROM society_entities WHERE kind='npcs' AND entity_id='1'").run();
 assert.equal(await read(key(1200)),null);
});
test('composes through #343 and the #340 bus surface, never creates total coverage, never trusts conflicting or player-tagged NPC duplicates',async t=>{
 const {env,key}=await setup(t),k=key(1200);
 const wrap=fn=>withCommuterFeet(env.XILE_DB,withCivicObstacles(env.XILE_DB,fn));
 const full=await wrap(ext)(k);assert.ok(full.pedestrians.length);
 const b=full.pedestrians[0],f={epoch:{id:k.epoch.split(':')[0],at:base},expectedVersion:k.worldVersion,
  clock:{worldMs:k.worldMs,motionMs:k.motionMs,revision:k.revision,paused:false}};
 const scene=await sceneSurface(wrap(ext))(f,null);assert.ok(scene.bodies.some(q=>q.kind==='pedestrian'&&q.x===b.x&&q.y===b.y));
 assert.equal((await wrap(q=>({...ext(q),pedestrians:[b]}))(k)).pedestrians.length,full.pedestrians.length);
 for(const bad of [{pedestrians:[{...b,x:b.x+5}]},{pedestrians:[{...b,actor:{uid:'z',cid:'x',generation:1}}]},
  {parked:[b]},{coverage:{...ext(k).coverage,pedestrians:false}},{worldVersion:k.worldVersion+1}])
  assert.equal(await wrap(q=>({...ext(q),...bad}))(k),null);
});

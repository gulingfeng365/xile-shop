import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {buildRequest} from './build-preview.mjs';
import {suiteDelta,restoreSuite} from './build-site.mjs';
import {processWorld} from './worker.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {streetTop,streetInset} from '../../site/city2d-grid.js';
import {plotTemplate} from '../../site/city2d-build-plot-model.js';

test('CITY signpost, retained history, occupant safety and rebuilding with a fresh identity',
 {skip:!districtSites.length&&'run with CITY_NATIONAL=1'},async t=>{
 const env=sandbox(),{db}=env;
 t.after(()=>db.close());
 const a=await guest(db),b=await guest(db);
 const {id,i,j}=districtSites.find(q=>q.phase==='vacant');
 const url='http://localhost/api/world/build?site='+id;
 const state=()=>JSON.parse(db.prepare('SELECT body FROM society_world').get().body).development[id];
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const present=(actor,room='street')=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,0,?)')
  .run(actor,actor,room,i*840+180,streetTop(j)+streetInset(j)+520,Date.now());
 async function request(user,cmd,status=200){
  const response=await buildRequest(new Request(url,{method:cmd?'POST':'GET',
   headers:{cookie:'trial_id='+user.token,origin:'http://localhost','content-type':'application/json'},
   body:cmd&&JSON.stringify(cmd)}),env);
  const data=await response.json();assert.equal(response.status,status,data.error);return data
 }
 const command=(op,revision,plan)=>({id,op,revision,plan,eventId:crypto.randomUUID()});
 const build=command('construct',0,plotTemplate());
 await request(a,build,409);
 present(a.id);present(b.id);
 await request(a,command('construct',0,{}),400);
 await request(a,build);assert.equal((await request(a,build)).replay,true);
 assert.equal(state().phase,'building');
 assert(!state().exterior.floors[0].fixtures.some(f=>f.kind==='stairs'));
 await request(a,null,409);
 const identity=state().building;
 const settle=async()=>{now=state().until;await processWorld(env)};
 await settle();
 assert.deepEqual((await request(b)).plan,build.plan);
 await request(b,command('remodel',1,plotTemplate()),403);
 await request(a,command('remodel',1,plotTemplate('court')));
 assert.equal(state().building,identity);
 await settle();present(b.id,id+':1');
 const remove=command('remove',2);
 await request(a,remove,409);
 present(b.id);await request(a,remove);
 await settle();assert.equal(state().phase,'vacant');
 await request(a,command('construct',0,build.plan),409);
 await request(b,command('construct',3,build.plan));
 assert.notEqual(state().building,identity);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trial_blueprints').get().n,4);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trial_templates').get().n,2);
 await settle();
 assert.deepEqual((await request(b)).plan,build.plan);
 db.prepare("UPDATE trial_templates SET body='{}'").run();
 await request(b,null,500);
 assert.equal(db.prepare('SELECT sum(deposit) AS balance FROM bank_accounts').get().balance,4000)
});

test('suite ownership, floor isolation, conditional reads, remodel CAS and asset protection',
 {skip:!districtSites.length&&'run with CITY_NATIONAL=1'},async t=>{
 const env=sandbox(),{db}=env;
 t.after(()=>db.close());
 const owner=await guest(db),visitor=await guest(db);
 const {id,i,j}=districtSites.find(q=>q.phase==='vacant');
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const state=()=>JSON.parse(db.prepare('SELECT body FROM society_world').get().body).development[id];
 async function request(user,query,body,status=200){
  const response=await buildRequest(new Request('http://localhost/api/world/build?'+query,{
   method:body?'POST':'GET',headers:{cookie:'trial_id='+user.token,origin:'http://localhost','content-type':'application/json'},
   body:body&&JSON.stringify(body)
  }),env);
  const data=await response.text();
  assert.equal(response.status,status,data);
  if(status===204)return assert.equal(data,'');
  return JSON.parse(data)
 }
 async function change(op,revision,plan,status=200){
  db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,0,?)')
   .run(owner.id,owner.id,'street',i*840+180,streetTop(j)+streetInset(j)+520,Date.now());
  await request(owner,'site='+id,{id,op,revision,plan,eventId:crypto.randomUUID()},status);
  if(status===200){now=state().until;await processWorld(env)}
 }
 const shell=plotTemplate('full'),upper=structuredClone(shell.floors[0]);
 upper.fixtures=upper.fixtures.filter(f=>f.kind!=='entry');
 upper.facade='glass';
 shell.floors.push(upper);
 await change('construct',0,shell);
 const prefix='unit=site:'+state().building+':',up=prefix+'2';
 await request(owner,prefix+'3',null,404);
 await request(owner,'unit=home:1:101&since=0',null,204);
 const initial=await request(owner,up);
 assert.equal(initial.canEdit,true);
 assert.equal(initial.shellRevision,1);
 assert.equal(state().exterior.floors[1].facade,'glass');
 assert.equal((await request(visitor,up)).canEdit,false);
 const save=({plan,revision})=>({plan,revision,eventId:crypto.randomUUID()});
 initial.plan.items.push({id:crypto.randomUUID(),kind:'lamp',x:530,y:180,r:0,stored:false});
 await request(visitor,up,save(initial),403);
 const purchase=save(initial);
 const bought=await request(owner,up,purchase);
 assert.equal(bought.balance,1880);
 assert.deepEqual(await request(owner,up,purchase),bought);
 await request(visitor,up+'&since='+bought.revision,null,204);
 const view=await request(visitor,up+'&since='+initial.revision);
 assert.deepEqual(view.plan,bought.plan);
 assert.deepEqual(view.owned,[]);
 const ground=await request(owner,prefix+'1');
 assert.deepEqual(ground.plan.items,[]);
 await request(owner,prefix+'1',{...save(ground),plan:bought.plan},409);
 await change('remove',1,null,409);
 await change('remodel',1,plotTemplate(),409);
 const narrow=structuredClone(shell);
 narrow.floors[1].cells=plotTemplate().floors[0].cells;
 await change('remodel',1,narrow,409);
 assert.deepEqual(await request(owner,up),bought);
 await change('remodel',1,{...shell,roof:'flat'});
 await request(owner,up,save(bought),409);
 await request(owner,prefix+'1',save(ground),409);
 const edited=await request(owner,up);
 assert.deepEqual(edited.plan,bought.plan);
 assert.equal(edited.shellRevision,2);
 edited.plan.items[0].stored=true;
 const stored=await request(owner,up,save(edited));
 await change('remove',2,null,409);
 stored.plan.items=[];
 const cleared=await request(owner,up,save(stored));
 assert.equal(cleared.balance,1940);
 await change('remodel',2,plotTemplate());
 await request(owner,up,null,404);
 await change('remodel',3,shell);
 await request(owner,up,save(cleared),409);
 await change('remove',4);
 await request(owner,up,null,404)
});

test('suite codec keeps only changes and rejects unmatched assets or noncanonical deltas',()=>{
 const blueprint=plotTemplate();
 const empty=restoreSuite(blueprint,0,null,[]);
 assert.equal(suiteDelta(blueprint,0,empty),null);
 assert.deepEqual(suiteDelta(blueprint,0,{...empty,floor:1}),{v:1,floor:1});
 const id=crypto.randomUUID();
 const diff={v:1,items:[{id,kind:'lamp',x:200,y:180,r:0,stored:false}]};
 const asset={id,actor:'trial',sold:0};
 assert.deepEqual(restoreSuite(blueprint,0,diff,[asset]),{...empty,...diff});
 assert.throws(()=>restoreSuite(blueprint,0,diff,[]));
 assert.throws(()=>restoreSuite(blueprint,0,diff,[{...asset,sold:1}]));
 assert.throws(()=>restoreSuite(blueprint,0,{v:1,paper:0},[]));
 assert.throws(()=>restoreSuite(blueprint,0,{v:1,unknown:1},[]))
});

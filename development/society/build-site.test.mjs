import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {buildRequest} from './build-preview.mjs';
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
 assert.equal(db.prepare('SELECT sum(deposit) AS balance FROM bank_accounts').get().balance,4000)
});

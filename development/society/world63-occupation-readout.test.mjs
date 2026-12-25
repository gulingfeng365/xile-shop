import {test} from 'node:test';
import assert from 'node:assert/strict';
import {create} from './model.mjs';
import {occupationCityParam,occupationReadout} from './world63-occupation-readout.mjs';
import {byCity} from '../../site/city2d-employment.js';
const worldMs=1700000000000;
test('strict city feed parameter; no missing or aliased city',()=>{
 for(const x of [null,'','01','-1','63','1e1',' 0','1.0'])assert.equal(occupationCityParam(x),null);
 assert.equal(occupationCityParam('0'),0);assert.equal(occupationCityParam('62'),62)
});
test('63 city readouts preserve census, fixed roster evidence and unknown staffing',()=>{
 const state=create(worldMs);
 const before=JSON.stringify(state),views=Array.from({length:63},(_,city)=>occupationReadout(state,{city,version:7,worldMs}));
 assert.equal(views.reduce((a,v)=>a+v.modelPopulation,0),25000000);
 assert.equal(views.flatMap(v=>v.rows).reduce((a,r)=>a+r.rosterCount,0),3779);
 assert.equal(views.flatMap(v=>v.rows).reduce((a,r)=>a+r.modelWorkers,0),11791445);
 assert.equal(views.flatMap(v=>v.rows).reduce((a,r)=>a+r.modelJobs,0),12678963);
 for(const v of views)for(const r of v.rows){
  assert.equal(r.revision,7); assert.equal(r.verified,true);
  for(const k of ['employedCount','scheduledCount','onDutyCount','unemployedCount'])assert.equal(r[k],null)
 }
 assert.equal(JSON.stringify(state),before)
});
test('missing records, invalid model deltas and mismatched workplaces do not imply staffing',()=>{
 const state=create(worldMs);delete state.npcs[5];
 state.firms[1].city=1;
 const key=byCity[0].find(r=>r.sector===2).key;
 state.labour={[key]:[0,Number.MAX_SAFE_INTEGER]};
 const view=occupationReadout(state,{city:0,version:7,worldMs});
 assert.equal(view.rows[1].rosterCount,null);
 assert.equal(view.rows[2].modelJobs,null);
 assert.equal(view.rows[2].modelWorkers,null);
 assert.equal(view.rows[1].onDutyCount,null);
 assert.equal(occupationReadout(state,{city:0,version:0,worldMs}),null)
});
import {guest,sandbox} from './preview.mjs';
import {writeState} from './storage.mjs';
import {act} from './model.mjs';
import {world63AuthEntry} from './world63-auth-entry.mjs';
import {readOccupationReadout} from './world63-occupation-readout.mjs';

test('authorized exact snapshot route selects bounded records, no mutations or private fields',async()=>{
 const {db,XILE_DB}=sandbox();
 try{
  const {id,token}=await guest(db);
  const state=create(worldMs);act(state,id,{type:'shop',firm:6,price:18});
  for(const stmt of writeState(XILE_DB,state,7))stmt.run();
  // Extra unrelated records cannot enter the fixed-city aggregate.
  db.prepare("INSERT INTO society_entities VALUES('npcs','99000',7,?)").run('{"private":"not returned"}');
  const before=db.prepare('SELECT count(*) n FROM society_entities').get().n;
  const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json({worldMs,rate:0,paused:true,revision:2})}};
  const app=world63AuthEntry({});
  const get=(q,cookie='__Host-xile_session='+token,method='GET')=>app.fetch(new Request('https://test.invalid/api/world/society?feed=occupation'+q,{method,headers:cookie?{cookie}:undefined}),env);
  assert.equal((await get('&city=0','')).status,401);
  assert.equal((await get('&city=0',undefined,'POST')).status,405);
  assert.equal((await get('&city=0&city=1')).status,400);
  assert.equal((await get('&city=63')).status,400);
  const res=await get('&city=62');
  assert.equal(res.status,200);
  assert.match(res.headers.get('cache-control'),/private, no-store/);
  const payload=await res.json();
  assert.deepEqual(Object.keys(payload),['occupationReadout']);
  const out=payload.occupationReadout;
  assert.equal(out.city,62);assert.equal(out.worldVersion,7);
  assert.equal(out.rows.reduce((a,r)=>a+r.rosterCount,0),60);
  assert.doesNotMatch(JSON.stringify(out),/private|receipt|funds|token|uid|nameSource/);
  assert.equal(await readOccupationReadout(XILE_DB,{uid:id,city:62,version:6,processedMs:worldMs,worldMs}),null);
  assert.equal(await readOccupationReadout(XILE_DB,{uid:id+'missing',city:62,version:7,processedMs:worldMs,worldMs}),null);
  assert.equal(db.prepare('SELECT count(*) n FROM society_entities').get().n,before);
  assert.equal(db.prepare('SELECT version FROM society_world').get().version,7)
 }finally{db.close()}
});

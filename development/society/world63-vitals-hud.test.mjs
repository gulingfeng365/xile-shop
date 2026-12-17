import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {create,act} from './model.mjs';
import {sceneCondition} from './player-scene-condition.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {readState,writeState} from './storage.mjs';
import {guest,sandbox} from './preview.mjs';
import {bindSceneCondition} from '../../site/city2d-scene-condition.js';

function panelFor(keys){
 const rows=Object.fromEntries(keys.map(key=>{
  const count={textContent:''},label={hidden:true,querySelector:()=>count};
  return [key,{meter:{dataset:{vital:key},max:100,value:0,parentElement:label},label,count}];
 }));
 const panel={hidden:true,querySelectorAll:()=>Object.values(rows).map(q=>q.meter)};
 return {panel,rows};
}
const values=rows=>Object.fromEntries(Object.entries(rows).map(([key,row])=>
 [key,row.label.hidden?null:row.count.textContent]));

test('HUD displays recorded zero, hides unsupported fields and clears closed-session readings',()=>{
 const {panel,rows}=panelFor(['health','shield','protection']);
 const update=bindSceneCondition(panel);
 update({health:{value:0,max:100},shield:{value:-2,max:30},protection:{value:0,max:12}});
 assert.equal(panel.hidden,false);
 assert.deepEqual(values(rows),{health:'0/100',shield:null,protection:'0/12'});
 update({health:{value:28,max:100},shield:{value:116,max:140},protection:{value:101,max:100}});
 assert.deepEqual(values(rows),{health:'28/100',shield:'116/140',protection:null});
 assert.equal(rows.shield.meter.max,140);
 update(undefined);
 assert.equal(panel.hidden,true);
 assert.deepEqual(values(rows),{health:null,shield:null,protection:null});
 for(const row of Object.values(rows)){
  assert.equal(row.count.textContent,'');
  assert.equal(row.meter.value,0);
 }
 assert.doesNotThrow(()=>bindSceneCondition(null)(undefined));
});

test('a verified meter above 30 is readable at higher fitness, and ageing only clamps it down',()=>{
 const armor={key:'test-private-equipment',max:12,durability:4},p={vitals:{natural:35,protection:armor},fitness:100};
 assert.deepEqual(sceneCondition(p,100),{health:{value:100,max:100},shield:{value:39,max:52},swimTrained:false,
  protection:{value:4,max:12}});
 assert.deepEqual(sceneCondition({...p,fitness:10},100).shield,{value:26,max:34});
 assert.equal(sceneCondition({...p,vitals:{natural:41,protection:armor}},100).shield,null);
 assert.equal(sceneCondition({...p,vitals:{natural:35,protection:{...armor,durability:13}}},100).protection,undefined);
 assert.equal(p.vitals.natural,35);
});

test('packed map HUD renders old and changed saved states from the actual authorized SQLite path',async()=>{
 const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
 const packed=execFileSync('python',[build,'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:12_000_000})
  .replace("'./world63-owner-entry.mjs'",JSON.stringify(new URL('./world63-owner-entry.mjs',import.meta.url).href));
 const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(packed).toString('base64'));
 const env=sandbox(),worldMs=1700000000000,clock={worldMs,paused:false,rate:50,revision:19};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const origin='https://world63-hud-fixture.invalid',api='/api/world/world63/society';
 try{
  const [old,tracked]=await Promise.all([guest(env.db,1200),guest(env.db,1300)]);
  const initial=create(worldMs);
  for(const p of [old,tracked])act(initial,p.id,{type:'stride',run:false});
  delete initial.people[old.id].effort;
  Object.assign(initial.people[tracked.id],{cid:'fixture-actual-role',generation:2,fitness:100,health:83,vitals:{
   natural:35,protection:{key:'private-equipment-fixture',max:12,durability:12}
  }});
  await env.XILE_DB.batch(writeState(env.XILE_DB,initial,1));
  const get=(path,p)=>app.fetch(new Request(origin+path,{headers:{Cookie:'__Host-xile_session='+p.token,'X-Xile-Map-Mode':'national-63'}}),env);
  const read=async p=>{
   const response=await get(api,p);assert.equal(response.status,200);
   return response.json()
  };
  const response=await get('/open-world',old);assert.equal(response.status,200);
  const html=await response.text(),section=html.match(/<section[^>]+id="world63Condition"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section,/防具耐久/);
  const labels=[...section.matchAll(/<meter data-vital="([a-z]+)"[^>]+><\/meter><span aria-hidden="true" data-vital-value>/g)].map(m=>m[1]);
  assert.deepEqual(labels,['health','shield','protection']);
  const beforeScript=await get('/world63-assets/city2d.js',old);
  assert.equal(beforeScript.status,200);
  const imported=(await beforeScript.text()).match(/import \{bindSceneCondition\} from ['"]([^'"]+)['"]/);
  assert.ok(imported);
  const hudURL=new URL(imported[1],origin+'/world63-assets/city2d.js');
  assert.equal(hudURL.pathname,'/world63-assets/city2d-scene-condition.js');
  const hudAsset=await get(hudURL.pathname+hudURL.search,old);
  assert.equal(hudAsset.status,200);
  const {bindSceneCondition:packagedBind}=await import('data:text/javascript;base64,'+Buffer.from(await hudAsset.text()).toString('base64'));
  const {panel,rows}=panelFor(labels);
  const draw=packagedBind(panel);
  const legacy=await read(old);
  assert.equal(legacy.me.cid,undefined);
  draw(legacy.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'100/100',shield:'30/30',protection:null});
  assert.equal((await readState(env.XILE_DB)).version,1);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,0);

  const view=await read(tracked);
  draw(view.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'83/100',shield:'47/52',protection:'12/12'});
  assert.equal(view.me.vitals,undefined);
  assert.equal(view.me.sceneHazard,undefined);
  assert.equal(JSON.stringify(view.me).includes('private-equipment-fixture'),false);

  // An isolated, trusted domain event is committed via the actual ledger
  // transaction. There is no HTTP damage route or local meter simulation.
  const effect=async (sequence,load)=>{
   const before=await readState(env.XILE_DB),p=before.state.people[tracked.id];
   const result=applyWorld63SceneVitals(p,{kind:'contact',cid:p.cid,generation:p.generation,
    sequence,at:worldMs,load},clock,world63LifePolicy);
   assert.equal(result.applied,true,result.reason);
   const version=before.version+1,state={...before.state,people:{...before.state.people,[tracked.id]:result.actor}};
   const receipt=env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
    '','isolated-vitals-hud-'+sequence,'fixture-verified-ordinary-contact',0,version,worldMs);
   await env.XILE_DB.batch([receipt,...writeState(env.XILE_DB,state,version,before.previous)]);
  };
  await effect(1,'light');
  draw((await read(tracked)).me.sceneCondition);
  assert.deepEqual(values(rows),{health:'83/100',shield:'39/52',protection:'4/12'});
  await effect(2,'severe');
  const after=await read(tracked);
  draw(after.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'56/100',shield:'0/52',protection:'0/12'});
  assert.equal(after.me.generation,2);
  assert.equal(after.me.incident,undefined);
  assert.equal(after.account.deposit,1300);
  assert.deepEqual(legacy.me.sceneCondition,(await read(old)).me.sceneCondition);
  assert.equal((await read(old)).account.deposit,1200);
  assert.equal((await readState(env.XILE_DB)).version,3);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,2);
  draw((await read(old)).me.sceneCondition);
  assert.deepEqual(values(rows),{health:'100/100',shield:'30/30',protection:null});
  assert.equal(rows.protection.meter.value,0);
 }finally{env.db.close()}
});

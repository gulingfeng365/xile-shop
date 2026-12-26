import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {create,act,view} from './model.mjs';
import {sceneCondition} from './player-scene-condition.mjs';
import {applyWorld63SceneVitals} from './world63-scene-vitals.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {readState,writeState} from './storage.mjs';
import {guest,sandbox} from './preview.mjs';
import {hash} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {bindSceneCondition,bindWornProtection} from '../../site/city2d-scene-condition.js';

function panelFor(keys){
 const rows=Object.fromEntries(keys.map(key=>{
  const count={textContent:''},label={hidden:true,querySelector:()=>count};
  return [key,{meter:{dataset:{vital:key},max:100,value:0,parentElement:label},label,count}];
 }));
 const injury={hidden:true,textContent:''};
 const panel={hidden:true,querySelectorAll:()=>Object.values(rows).map(q=>q.meter),
  querySelector:key=>key==='[data-scene-injury]'?injury:null};
 return {panel,rows,injury};
}
const values=rows=>Object.fromEntries(Object.entries(rows).map(([key,row])=>
 [key,row.label.hidden?null:row.count.textContent]));

test('HUD displays recorded zero, hides unsupported fields and clears closed-session readings',()=>{
 const {panel,rows,injury}=panelFor(['health','shield','protection']);
 const update=bindSceneCondition(panel);
 update({health:{value:0,max:100},shield:{value:-2,max:30},protection:{value:0,max:12}});
 assert.equal(panel.hidden,false);
 assert.deepEqual(values(rows),{health:'0/100',shield:null,protection:'0/12'});
 assert.equal(injury.hidden,true);
 update({health:{value:28,max:100},shield:{value:116,max:140},protection:{value:101,max:100},injury:'major'});
 assert.deepEqual(values(rows),{health:'28/100',shield:'116/140',protection:null});
 assert.equal(rows.shield.meter.max,140);
 assert.deepEqual(injury,{hidden:false,textContent:'重伤'});
 // Ignore unknown values and never manufacture an injury from a bad meter.
 for(const snapshot of [
  {health:{value:1,max:100},injury:'unsupported'},
  {health:{value:1,max:5},injury:'requires-care'},
  {health:{value:100,max:100},injury:'requires-care'}
 ]){update(snapshot);assert.deepEqual(injury,{hidden:true,textContent:''})}
 update({health:{value:1,max:100},injury:'requires-care'});
 assert.deepEqual(injury,{hidden:false,textContent:'需要救助'});
 update(undefined);
 assert.deepEqual(injury,{hidden:true,textContent:''});
 assert.equal(panel.hidden,true);
 assert.deepEqual(values(rows),{health:null,shield:null,protection:null});
 for(const row of Object.values(rows)){
  assert.equal(row.count.textContent,'');
  assert.equal(row.meter.value,0);
 }
 assert.doesNotThrow(()=>bindSceneCondition(null)(undefined));
});

test('worn protection is an authenticated, read-only backpack row and a hidden tab does not reuse its stale snapshot',()=>{
 const row={hidden:true,textContent:''},bag=bindWornProtection(row),make=(value,max=12)=>({me:{sceneCondition:{protection:{value,max}}}});
 const first=make(4),scope='b'.repeat(64);
 bag.update(first,'invalid');
 assert.deepEqual(row,{hidden:true,textContent:''});
 bag.update(first,scope);
 assert.deepEqual(row,{hidden:false,textContent:'已穿戴防具 · 耐久 4/12'});
 bag.suspend(first);
 bag.update(first,scope);
 assert.deepEqual(row,{hidden:true,textContent:''});
 bag.update(make(0),scope);
 assert.deepEqual(row,{hidden:false,textContent:'已穿戴防具 · 耐久 0/12 · 已耗尽，不再提供额外护盾'});
 bag.update(make(12),'c'.repeat(64));
 assert.deepEqual(row,{hidden:false,textContent:'已穿戴防具 · 耐久 12/12'});
 bag.update(make(150,180),scope);
 assert.deepEqual(row,{hidden:false,textContent:'已穿戴防具 · 耐久 150/180'});
 for(const invalid of [make(-1),make(21),make(1,401),make(1,0),make('0'),{me:{sceneCondition:{}}},null]){
  bag.update(invalid,scope);
  assert.deepEqual(row,{hidden:true,textContent:''});
 }
 bag.update(first,scope);bag.clear();
 assert.deepEqual(row,{hidden:true,textContent:''});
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
 const env=sandbox(),worldMs=1700000000000;
 const proofClock={worldMs,paused:false,rate:50,revision:19};
 const clock={...proofClock,rate:1.5,protocol:dualPhaseV1,motionMs:13500};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const origin='https://world63-hud-fixture.invalid',api='/api/world/world63/society';
 try{
  const [old,tracked]=await Promise.all([guest(env.db,1200),guest(env.db,1300)]);
  const refresh={...tracked,token:'scene-vitals-second-session'};
  env.db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh.token),tracked.id);
  const initial=create(worldMs);
  for(const p of [old,tracked])act(initial,p.id,{type:'stride',run:false});
  delete initial.people[old.id].effort;
  Object.assign(initial.people[tracked.id],{cid:'fixture-actual-role',generation:2,fitness:100,health:83,vitals:{
   natural:35,protection:{key:'private-equipment-fixture',max:12,durability:12}
  }});
  const epoch=env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
   .bind('','national-initial-world.formal.v1','initial-national-world',0,1,worldMs);
  await env.XILE_DB.batch([epoch,...writeState(env.XILE_DB,initial,1)]);
  const get=(path,p)=>app.fetch(new Request(origin+path,{headers:{Cookie:'__Host-xile_session='+p.token,'X-Xile-Map-Mode':'national-63'}}),env);
  const read=async p=>{
   const response=await get(api,p);assert.equal(response.status,200);
   return response.json()
  };
  const response=await get('/open-world',old);assert.equal(response.status,200);
  const html=await response.text(),section=html.match(/<section[^>]+id="world63Condition"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(section,/防具耐久/);
  assert.match(section,/<span hidden data-scene-injury role="status"><\/span>/);
  const labels=[...section.matchAll(/<meter data-vital="([a-z]+)"[^>]+><\/meter><span aria-hidden="true" data-vital-value>/g)].map(m=>m[1]);
  assert.deepEqual(labels,['health','shield','protection']);
  const beforeScript=await get('/world63-assets/city2d.js',old);
  assert.equal(beforeScript.status,200);
  const client=await beforeScript.text();
  const imported=client.match(/import \{bindSceneCondition\} from ['"]([^'"]+)['"]/);
  assert.ok(imported);
  const hudURL=new URL(imported[1],origin+'/world63-assets/city2d.js');
  assert.equal(hudURL.pathname,'/world63-assets/city2d-scene-condition.js');
  const hudAsset=await get(hudURL.pathname+hudURL.search,old);
  assert.equal(hudAsset.status,200);
  const {bindSceneCondition:packagedBind,bindWornProtection:packagedBackpack}=await import('data:text/javascript;base64,'+Buffer.from(await hudAsset.text()).toString('base64'));
  const pocketPath=client.match(/import \{[^}]*\bpocket\b[^}]*\} from ['"]([^'"]+city2d-pocket\.js[^'"]*)['"]/)?.[1];
  assert.ok(pocketPath);
  const pocketURL=new URL(pocketPath,origin+'/world63-assets/city2d.js');
  assert.equal(pocketURL.pathname,'/world63-assets/city2d-pocket.js');
  const pocketAsset=await get(pocketURL.pathname+pocketURL.search,old);
  assert.equal(pocketAsset.status,200);
  const pocketSource=await pocketAsset.text();
  assert.match(pocketSource,/import \{bindWornProtection\} from '.\/city2d-scene-condition\.js/);
  assert.match(pocketSource,/data-worn-protection/);
  assert.match(pocketSource,/wornProtection.update\(state\(\),document.hidden\?null:officialIdentity\(\)\)/);
  assert.match(pocketSource,/wornProtection.suspend\(state\(\)\)/);
  const {panel,rows,injury}=panelFor(labels);
  const draw=packagedBind(panel),bagRow={hidden:true,textContent:''},bag=packagedBackpack(bagRow);
  const bagDraw=view=>bag.update(view,view?.visualReturnScope);
  const legacy=await read(old);
  assert.equal(legacy.me.cid,undefined);
  draw(legacy.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'100/100',shield:'30/30',protection:null});
  assert.equal((await readState(env.XILE_DB)).version,1);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,1);
  assert.match(legacy.visualReturnScope,/^[a-f0-9]{64}$/);
  bagDraw(legacy);
  assert.deepEqual(bagRow,{hidden:true,textContent:''});

  const view=await read(tracked);
  assert.notEqual(view.visualReturnScope,legacy.visualReturnScope);
  draw(view.me.sceneCondition);
  bagDraw(view);
  assert.deepEqual(bagRow,{hidden:false,textContent:'已穿戴防具 · 耐久 12/12'});
  assert.deepEqual(values(rows),{health:'83/100',shield:'47/52',protection:'12/12'});
  assert.deepEqual(injury,{hidden:false,textContent:'轻伤'});
  assert.equal(view.me.vitals,undefined);
  assert.equal(view.me.sceneHazard,undefined);
  assert.equal(JSON.stringify(view.me).includes('private-equipment-fixture'),false);

  // An isolated, trusted domain event is committed via the actual ledger
  // transaction. There is no HTTP damage route or local meter simulation.
  const effect=async (sequence,load)=>{
   const before=await readState(env.XILE_DB),p=before.state.people[tracked.id];
   const result=applyWorld63SceneVitals(p,{kind:'contact',cid:p.cid,generation:p.generation,
    sequence,at:worldMs,load},proofClock,world63LifePolicy);
   assert.equal(result.applied,true,result.reason);
   const version=before.version+1,state={...before.state,people:{...before.state.people,[tracked.id]:result.actor}};
   const receipt=env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
    '','isolated-vitals-hud-'+sequence,'fixture-verified-ordinary-contact',0,version,worldMs);
   await env.XILE_DB.batch([receipt,...writeState(env.XILE_DB,state,version,before.previous)]);
  };
  await effect(1,'light');
  const scuffed=await read(tracked);
  draw(scuffed.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'83/100',shield:'39/52',protection:'4/12'});
  bagDraw(scuffed);
  assert.deepEqual(bagRow,{hidden:false,textContent:'已穿戴防具 · 耐久 4/12'});
  bag.suspend(scuffed);bagDraw(scuffed);
  assert.deepEqual(bagRow,{hidden:true,textContent:''});
  await effect(2,'severe');
  const after=await read(refresh);
  assert.equal(after.visualReturnScope,view.visualReturnScope);
  bagDraw(after);
  assert.deepEqual(bagRow,{hidden:false,textContent:'已穿戴防具 · 耐久 0/12 · 已耗尽，不再提供额外护盾'});
  const reopenedBag={hidden:true,textContent:''};
  packagedBackpack(reopenedBag).update(after,after.visualReturnScope);
  assert.deepEqual(reopenedBag,bagRow);
  // A fresh page using a new session gets the same character and exact state.
  const reopened=panelFor(labels);
  packagedBind(reopened.panel)(after.me.sceneCondition);
  assert.deepEqual(reopened.injury,{hidden:false,textContent:'轻伤'});
  assert.equal(after.trafficClock.rate,1.5);
  draw(after.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'56/100',shield:'0/52',protection:'0/12'});
  await effect(3,'heavy');
  draw((await read(tracked)).me.sceneCondition);
  assert.deepEqual(injury,{hidden:false,textContent:'重伤'});
  await effect(4,'heavy');
  assert.equal((await read(refresh)).me.sceneCondition?.health.value,2);
  await effect(5,'light');
  const guarded=await read(refresh);
  draw(guarded.me.sceneCondition);
  assert.deepEqual(injury,{hidden:false,textContent:'需要救助'});
  assert.equal(guarded.me.sceneCondition.health.value,1);
  assert.equal(guarded.me.cid,'fixture-actual-role');
  assert.equal(guarded.me.generation,2);
  assert.equal(after.me.generation,2);
  assert.equal(after.me.incident,undefined);
  assert.equal(after.account.deposit,1300);
  assert.deepEqual(legacy.me.sceneCondition,(await read(old)).me.sceneCondition);
  assert.equal((await read(old)).account.deposit,1200);
  assert.equal((await readState(env.XILE_DB)).version,6);
  assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,6);
  const other=await read(old);
  bagDraw(other);
  assert.deepEqual(bagRow,{hidden:true,textContent:''});
  bagDraw(after);
  const expired=await get(api,{token:'expired-worn-protection-fixture'});
  assert.equal(expired.status,401);
  bagDraw(await expired.json());
  assert.deepEqual(bagRow,{hidden:true,textContent:''});
  draw(other.me.sceneCondition);
  assert.deepEqual(values(rows),{health:'100/100',shield:'30/30',protection:null});
  assert.equal(rows.protection.meter.value,0);
  assert.deepEqual(injury,{hidden:true,textContent:''});
 }finally{env.db.close()}
});

test('own removable equipment projects only recognized slot keys and never raw vitals',()=>{
 const s=create(1802480205842);
 const p=s.people.fixture={...view(s,'fixture').me,vitals:{
  armor:{head:{key:'helmet-lv2',privateNote:'omit'},torso:{key:'vest-lv1'}},
  riotShield:{key:'riotshield'},protection:{key:'old-private'}
 }};
 const me=view(s,'fixture').me;
 assert.deepEqual(me.wornArmor,{armor:{head:{key:'helmet-lv2'},torso:{key:'vest-lv1'}},riotShield:{key:'riotshield'}});
 assert.equal(me.vitals,undefined);
 assert.equal(view(s,'other').me.wornArmor,undefined);
 p.vitals.armor={head:{key:'vest-lv1'},torso:{key:'unknown'}};
 delete p.vitals.riotShield;
 p.wornArmor=me.wornArmor;
 assert.equal(view(s,'fixture').me.wornArmor,undefined);
});

test('backpack shows verified base and worn locations only to the active wearer',()=>{
 const s=create(1802480205842),mode='d'.repeat(64);
 const item=(durability,max)=>({key:'private-gear',privateNote:'omit',durability,max});
 s.people.fixture={...view(s,'fixture').me,fitness:50,vitals:{natural:7,
  protection:item(5,12),armor:{head:item(4,16),legs:item(0,20)},riotShield:item(10,30)}};
 const data=view(s,'fixture'),row={},detail={},bag=bindWornProtection(row,detail);
 bag.update(data,mode);
 assert.equal(detail.textContent,'基础护盾 7/30 · 头部 4/16 · 躯干 5/12 · 腿部 0/20 · 防暴盾 10/30。护具按部位生效。');
 assert.equal(detail.hidden,false);
 assert.doesNotMatch(JSON.stringify(data.me.sceneCondition),/private-gear|omit/);
 bag.suspend(data);
 assert.deepEqual(detail,{hidden:true,textContent:''});
 bag.update(data,mode);
 assert.equal(detail.hidden,true);
 bag.update(view(s,'fixture'),mode);
 assert.equal(detail.hidden,false);
 bag.update(view(s,'other'),'e'.repeat(64));
 assert.deepEqual(detail,{hidden:true,textContent:''});
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {stageWorld63LegacyEquipmentShape as stage} from './world63-legacy-equipment-shape.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {grantCatalogLoadout} from './world63-combat.mjs';
import {DatabaseSync} from 'node:sqlite';
import {writeState,readState} from './storage.mjs';

test('blank player shape and missing legacy container do not initialize equipment, natural shield or life',()=>{
 const modern=newBlankPlayer(),same=stage(modern);
 assert.equal(same.ok,true);assert.equal(same.actor,modern);assert.deepEqual(same.added,[]);
 const old={cid:'fixture-owner',generation:1,fitness:87};
 const r=stage(old);
 assert.equal(r.ok,true);assert.deepEqual(r.added,['bag']);assert.deepEqual(r.actor,{...old,bag:{}});
 for(const key of ['armory','health','vitals','wornArmor'])assert.equal(Object.hasOwn(r.actor,key),false);
 assert.deepEqual(old,{cid:'fixture-owner',generation:1,fitness:87});
});

test('only missing maps in an existing legitimate armory and gear are cloned',()=>{
 const old={cid:'fixture-owner',generation:2,health:18,vitals:{natural:0,armor:{head:{key:'helmet-lv1',max:10,durability:0}}},
  bag:{'6':2},armory:{items:{opaqueOldItem:{history:'unchanged'}},gear:{owned:{'helmet-lv1':2}},records:[{history:'unchanged'}],unknownPrivate:'preserved'}};
 const before=JSON.stringify(old),r=stage(old);
 assert.equal(r.ok,true);assert.deepEqual(r.added,['armory.ammoByType','armory.gear.worn']);
 assert.deepEqual(r.actor,{...old,armory:{...old.armory,ammoByType:{},gear:{...old.armory.gear,worn:{}}}});
 assert.strictEqual(r.actor.bag,old.bag);assert.strictEqual(r.actor.vitals,old.vitals);
 assert.strictEqual(r.actor.armory.items,old.armory.items);
 assert.equal(JSON.stringify(old),before);
 assert.strictEqual(stage(r.actor).actor,r.actor);
});

test('an explicitly lazy armory or gear remains uninitialized',()=>{
 const one={bag:{},armory:null},two={bag:{},armory:{items:{},ammoByType:{},gear:null}},three={bag:{},armory:{items:{},ammoByType:{}}};
 assert.strictEqual(stage(one).actor,one);
 assert.strictEqual(stage(two).actor,two);
 assert.strictEqual(stage(three).actor,three);
 assert.deepEqual(stage(one).deferred,['armory-lazy']);
 assert.deepEqual(stage(two).deferred,['gear-lazy']);
 assert.equal(Object.hasOwn(stage(three).actor.armory,'gear'),false);
});

test('legacy single protection and stored view remain untouched, including zeros and shadowed slots',()=>{
 const old={cid:'fixture-owner',generation:2,health:1,vitals:{natural:0,
  protection:{key:'helmet-lv1',slot:'head',max:9,durability:0},armor:{head:null},
  armorReserve:{'vest-lv1':0}},wornArmor:{armor:{torso:{key:'vest-lv1'}}}};
 const out=stage(old);
 assert.equal(out.ok,true);assert.deepEqual(out.deferred,['armory-lazy','legacy-protection-retained','stored-view-not-authority']);
 assert.strictEqual(out.actor.vitals,old.vitals);assert.strictEqual(out.actor.wornArmor,old.wornArmor);
 assert.deepEqual(out.added,['bag']);
 assert.equal(Object.hasOwn(out.actor,'armory'),false);
});

test('malformed explicit containers fail atomically without partially inserting other defaults',()=>{
 const records=[
  {bag:null},{bag:[]},{armory:[]},{armory:{items:[]}}, {armory:{ammoByType:null}},
  {armory:{gear:[]}}, {armory:{gear:{owned:null}}}, {armory:{gear:{worn:[]}}},
  {vitals:[]},{vitals:{armor:5}},{vitals:{protection:'unknown'}},{vitals:{armorReserve:null}}
 ];
 for(const old of records){
  const before=JSON.stringify(old),r=stage(old);
  assert.equal(r.ok,false);assert.equal(r.actor,old);assert.deepEqual(r.added,[]);
  assert.ok(r.errors.length);assert.equal(JSON.stringify(old),before);
 }
});

test('exact existing persistence roundtrip only adds empty maps, preserving role and all opaque stored data',async t=>{
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))');
 const db={prepare(sql){const s=sqlite.prepare(sql);return {first:async()=>s.get(),all:async()=>({results:s.all()}),bind:(...v)=>({run:()=>s.run(...v)})}}};
 const player={cid:'fixture-owner',generation:1,health:7,unknown:{journal:[1]},armory:{gear:{worn:{unknown:'legacy-retained'}}},
  vitals:{natural:0,armor:{torso:{key:'vest-lv1',max:12,durability:0}}}};
 for(const statement of writeState(db,{now:10,people:{synthetic:player},npcs:[]},1))statement.run();
 const old=await readState(db),r=stage(old.state.people.synthetic);
 assert.equal(r.ok,true);assert.deepEqual(r.added,['bag','armory.items','armory.ammoByType','armory.gear.owned']);
 const next={...old.state,people:{...old.state.people,synthetic:r.actor}};
 for(const statement of writeState(db,next,2,old.previous))statement.run();
 const read=await readState(db);
 assert.deepEqual(read.state.people.synthetic,{...player,bag:{},armory:{...player.armory,items:{},ammoByType:{},gear:{...player.armory.gear,owned:{}}}});
 assert.equal(stage(read.state.people.synthetic).added.length,0);
});

test('a partial equipment fixture needs owned before grantCatalogLoadout can run',()=>{
 const old={cid:'synthetic-player',generation:1,armory:{gear:{worn:{}}}};
 const bytes=JSON.stringify(old);
 // The failing replay is a disposable copy; neither it nor the later
 // synthetic legal protective-item grant is part of the shape adapter.
 const before=JSON.parse(bytes);
 assert.throws(()=>grantCatalogLoadout(before.armory,'helmet-lv1'),TypeError);
 const r=stage(old);
 assert.equal(r.ok,true);
 assert.deepEqual(r.actor.armory.gear.owned,{});
 const trial=JSON.parse(JSON.stringify(r.actor));
 assert.equal(grantCatalogLoadout(trial.armory,'helmet-lv1').ok,true);
 assert.equal(trial.armory.gear.owned['helmet-lv1'],1);
 assert.equal(JSON.stringify(old),bytes);
 assert.deepEqual(r.actor.armory.gear.owned,{});
});

test('preserve typed and legacy stock, vehicle records, null prototypes and unknown own keys',()=>{
 const vehicle={model:'retained',durability:0};
 const gear=Object.assign(Object.create(null),{vehicles:{retained:vehicle}});
 const ammoByType={old:0};
 const actor=Object.assign(Object.create(null),{armory:{gear,ammo:7,ammoByType}});
 Object.defineProperty(actor,'__proto__',{value:{original:true},enumerable:true});
 const result=stage(actor);
 assert.equal(result.ok,true);
 assert.equal(Object.getPrototypeOf(result.actor),null);
 assert.equal(Object.getPrototypeOf(result.actor.armory.gear),null);
 assert.strictEqual(result.actor.__proto__,actor.__proto__);
 assert.strictEqual(result.actor.armory.gear.vehicles.retained,vehicle);
 assert.strictEqual(result.actor.armory.ammoByType,ammoByType);
 assert.equal(result.actor.armory.ammo,7);
 assert.deepEqual(result.actor.armory.gear.owned,{});
 assert.equal(Object.hasOwn(gear,'owned'),false);
 assert.equal(stage(result.actor).actor,result.actor);
});

test('reject malformed vehicles, hidden fields and accessors before staging any defaults',()=>{
 let calls=0;
 const hidden=Object.defineProperty({},'history',{value:1});
 const getter={get gear(){calls++;return {}}};
 const trap={get owned(){calls++;return {}}};
 const view={get protection(){calls++;return {}}};
 for(const actor of [{armory:{gear:{vehicles:[]}}},{armory:{gear:hidden}},{armory:getter},
                      {armory:{gear:trap}},{vitals:view}]){
  const result=stage(actor);
  assert.equal(result.ok,false);
  assert.strictEqual(result.actor,actor);
  assert.deepEqual(result.added,[]);
  assert.equal(Object.hasOwn(actor,'bag'),false);
 }
 assert.equal(calls,0);
});

test('missing typed stock and absent vehicle records never erase or imply ownership',()=>{
 for(const vehicles of [{},{vehicles:null}]){
  const gear={owned:{retained:1},...vehicles};
  const actor={armory:{gear,ammo:7},vitals:{protection:{key:'legacy',durability:0}}};
  const result=stage(actor);
  assert.equal(result.ok,true);
  assert.deepEqual(result.added,['bag','armory.items','armory.ammoByType','armory.gear.worn']);
  assert.equal(result.actor.armory.ammo,7);
  assert.deepEqual(result.actor.armory.ammoByType,{});
  assert.strictEqual(result.actor.armory.gear.owned,gear.owned);
  assert.deepEqual(result.actor.armory.gear,{...gear,worn:{}});
  assert.strictEqual(result.actor.vitals,actor.vitals);
  assert.equal(Object.hasOwn(gear,'worn'),false);
  assert.strictEqual(stage(result.actor).actor,result.actor);
 }
});

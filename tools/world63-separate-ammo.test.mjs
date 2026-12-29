// Game inventory and UI checks with disposable actors. No world data is read.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountedQuery} from '../development/society/world63-armory-field.mjs';
import {DatabaseSync} from 'node:sqlite';
import {create,act,advance} from '../development/society/model.mjs';
import {grantCatalogLoadout,reloadWorld63Magazine} from '../development/society/world63-combat.mjs';
import {catalogItem,AMMO_120MM,AMMO_125MM,AMMO_BULLET,reserveAmmo,ammunition,firearms,polishTanks} from '../site/city2d-gear-catalog.js';
import {magazineSize} from '../site/city2d-combat-controls.js';
import {mountedCannonDisplay,mountedCannonState} from '../site/city2d-combat-vehicles.js';
import {market,seconds} from '../site/city2d-armory.js';
import {catalogEquipmentCards} from '../site/city2d-equipment-panel.js';
const place={...market,room:'street',alias:'isolated'};
const driver=id=>({...place,vehicle:1,driverStyle:catalogItem(id).garageStyle});
const cmd=(s,op,model,spot=place,options={})=>act(s,'actor',{type:'armory',op,model,...options},null,spot,[]);
const cannon=(s,id,op,spot=driver(id))=>cmd(s,op,id,spot,{mounted:true,dx:30,dy:0});
const owned=s=>s.people.actor.armory;
const models=[...polishTanks(),...Object.values(firearms).filter(q=>q.explosive)];
const pack=q=>Object.values(ammunition).find(r=>r.ammo===q.ammo);

test('all seven explosive weapons are issued empty and require the correct stock',()=>{
 assert.equal(models.length,7);
 for(const spec of models){
  const a={ammo:55,selected:null,items:{}};
  const issued=grantCatalogLoadout(a,spec.id);
  const item=spec.cannon?issued.vehicle:a.items[spec.id];
  assert.equal(item.rounds,0,spec.id);
  assert.equal(reserveAmmo(a,spec.ammo),0);
  assert.equal(reloadWorld63Magazine(a,spec.id).reason,'no-ammo');
  const other=Object.values(ammunition).filter(q=>q.ammo!==spec.ammo);
  for(const q of other)grantCatalogLoadout(a,q.id);
  const before=JSON.stringify(a);
  assert.equal(reloadWorld63Magazine(a,spec.id).reason,'no-ammo');
  assert.equal(JSON.stringify(a),before);
  const source=pack(spec);
  grantCatalogLoadout(a,source.id);
  const result=reloadWorld63Magazine(a,spec.id);
  assert.equal(result.loaded,Math.min(source.pack,magazineSize(spec.id)));
  assert.equal(item.rounds+reserveAmmo(a,spec.ammo),source.pack);
  assert.equal(result.ammoType,spec.ammo);
  assert.equal(reserveAmmo(a,AMMO_BULLET),55);
  item.rounds--;
  if(spec.cannon)item.durability=16;
  const state=JSON.stringify(a);
  grantCatalogLoadout(a,spec.id);
  assert.equal(JSON.stringify(a),state,'no refill or repair on repeated grant of '+spec.id);
 }
});
test('same-calibre cannons share reserves, keep separate magazines and preserve saved damage',()=>{
 const a={ammo:11};
 for(const spec of polishTanks())grantCatalogLoadout(a,spec.id);
 for(const key of ['ammo-120mm','ammo-125mm'])grantCatalogLoadout(a,key);
 const S=mountedCannonDisplay;
 assert.equal(reloadWorld63Magazine(a,'pl-01').loaded,5);
 assert.equal(reloadWorld63Magazine(a,'leopard-2pl').reason,'no-ammo');
 assert.equal(S(a,'pt91-twardy').reserve,5);
 assert.equal(S(a,'leopard-2pl').reserve,0);
 a.gear.vehicles['pl-01'].rounds=2;
 a.gear.vehicles['pl-01'].durability=21;
 a.ammoByType[AMMO_120MM]=90;
 const b=JSON.parse(JSON.stringify(a));
 grantCatalogLoadout(b,'pl-01');
 assert.equal(S(b,'pl-01').rounds,2);
 assert.equal(S(b,'pl-01').reserve,90);
 assert.equal(b.gear.vehicles['pl-01'].durability,21);
 assert.equal(reloadWorld63Magazine(b,'pl-01').loaded,3);
 assert.equal(S(b,'leopard-2pl').reserve,87);
 assert.equal(S(b,'pt91-twardy').reserve,5);
 assert.equal(b.ammo,11);
});
test('mounted commands require fresh driver presence, matching garage model, legal stock and durability',()=>{
 const s=create(3600000),id='pt91-twardy';
 cmd(s,'issue','glock18');
 cmd(s,'issue',id);
 cmd(s,'issue','ammo-120mm');
 const a=owned(s),mag=()=>a.gear.vehicles[id],other=()=>a.items.glock18.rounds,initial=other();
 assert.equal(a.selected,'glock18');
 assert.throws(()=>cannon(s,id,'fire'),/尚未装填/);
 assert.throws(()=>cannon(s,id,'reload'),/125mm.*不足/);
 cmd(s,'issue','ammo-125mm');
 const invalid=[place,driver('pl-01'),{...driver(id),vehicle:0},{...driver(id),room:'flat:1'}];
 for(const pose of invalid)for(const op of ['reload','fire'])assert.throws(()=>cannon(s,id,op,pose),/驾驶/);
 assert.throws(()=>cmd(s,'reload',id),/驾驶/);
 assert.equal(owned(s).gear.vehicles[id].rounds,0);
 assert.equal(mountedCannonDisplay(a,id).reserve,5);
 cannon(s,id,'reload');
 assert.equal(mag().rounds,5);
 assert.equal(reserveAmmo(a,AMMO_125MM),0);
 assert.equal(reserveAmmo(a,AMMO_120MM),5);
 assert.equal(mountedCannonDisplay(a,id).rounds,5);
 advance(s,s.now+2*seconds);
 cannon(s,id,'fire');
 assert.equal(mag().rounds,4);
 assert.equal(other(),initial);
 assert.equal(s.armorySignals.at(-1).item.model,id);
 assert.equal(s.armorySignals.at(-1).ammo,AMMO_125MM);
 mag().durability=0;
 assert.equal(mountedCannonDisplay(a,id),null);
 assert.throws(()=>cannon(s,id,'reload'),/维修/);
 cmd(s,'issue',id);
 assert.equal(mag().durability,0);
 assert.equal(mag().rounds,4);
});
test('spending the last shell removes empty kit cards, even with a legacy owned-pack marker',()=>{
 const a={ammo:99};grantCatalogLoadout(a,'pt91-twardy');
 grantCatalogLoadout(a,'ammo-125mm');
 a.gear.owned['ammo-125mm']=7;
 const present=()=>catalogEquipmentCards(a,{armory:a},{ownedOnly:true}).some(q=>q.id==='ammo-125mm');
 assert.equal(present(),true);
 reloadWorld63Magazine(a,'pt91-twardy');
 assert.equal(present(),false);
 assert.equal(a.ammo,99);
});
test('garage reads never fabricate a vehicle; unrelated vehicles and malformed records have no cannon HUD',()=>{
 const id='leopard-2pl',a={gear:{owned:{[id]:1}}};
 assert.equal(mountedCannonState(a,id),null);
 assert.equal(a.gear.vehicles,undefined);
 for(const model of ['armored-suv','tactical-apc','armored-truck']){
  grantCatalogLoadout(a,model);
  assert.equal(mountedCannonDisplay(a,model),null);
  assert.equal(reloadWorld63Magazine(a,model).ok,false);
 }
 grantCatalogLoadout(a,id);
 for(const patch of [{rounds:-1},{rounds:50},{rounds:NaN},{model:'pl-01'},{garageStyle:'v-pl01'},{ammo:AMMO_125MM}]){
  const clone=structuredClone(a);
  Object.assign(clone.gear.vehicles[id],patch);
  assert.equal(mountedCannonDisplay(clone,id),null);
  assert.equal(reloadWorld63Magazine(clone,id).ok,false);
 }
});
test('the actual SQL joins the same vehicle and position and ignores stale poses and passengers',()=>{
 const source=readFileSync(new URL('../development/society/worker.mjs',import.meta.url),'utf8');
 assert.match(source,/at=await query\(drivingCannon\s*\?mountedQuery\s*:/);
 const sql=mountedQuery;
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(`CREATE TABLE society_presence(actor,room,x,y,alias,vehicle,seen);
   CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail);
   INSERT INTO society_presence VALUES ('A','street',1,2,'one',1,10),('B','street',2,1,'two',1,10);`);
  const set=db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)'),query=db.prepare(sql);
  const style='v-pt91twardy',drive={style,x:1,y:2};
  set.run('B',JSON.stringify({style,drive}));
  assert.equal(query.get('A',1),undefined);
  for(const row of [{style},{style,drive:{...drive,x:2}},{style:'sedan',drive}]){
   set.run('A',JSON.stringify(row));
   assert.equal(query.get('A',1),undefined);
  }
  set.run('A',JSON.stringify({style,drive}));
  assert.equal(query.get('A',1).driverStyle,style);
  assert.equal(query.get('A',10),undefined);
 }finally{db.close()}
});

test('older five-round handheld launchers keep surplus rounds in the matching stock exactly once',()=>{
 for(const id of ['m79','at4','rpg7']){
  const spec=catalogItem(id),a={items:{[id]:{model:id,ammo:spec.ammo,rounds:5}},ammoByType:{[spec.ammo]:3}};
  assert.equal(magazineSize(id),1);
  assert.equal(reloadWorld63Magazine(a,id).loaded,0);
  assert.equal(a.items[id].rounds,1);assert.equal(reserveAmmo(a,spec.ammo),7);
  assert.equal(reloadWorld63Magazine(a,id).loaded,0);
  assert.equal(reserveAmmo(a,spec.ammo),7);
  a.items[id].rounds=0;
  assert.equal(reloadWorld63Magazine(a,id).loaded,1);
  assert.equal(reserveAmmo(a,spec.ammo),6);
  for(const bad of [{model:'other',rounds:3},{rounds:9},{ammo:'invalid',rounds:4}]){
   const fake=structuredClone(a);Object.assign(fake.items[id],bad);
   const copy=structuredClone(fake);
   assert.equal(reloadWorld63Magazine(fake,id).ok,false);
   assert.deepEqual(fake,copy);
  }
  const old={items:{[id]:{model:id,finish:0,trim:false}}};
  assert.equal(reloadWorld63Magazine(old,id).reason,'no-ammo');
  grantCatalogLoadout(old,pack(spec).id);
  assert.equal(reloadWorld63Magazine(old,id).loaded,1);
  assert.equal(old.items[id].ammo,spec.ammo);
 }
 assert.equal(magazineSize('mgl'),6);
});

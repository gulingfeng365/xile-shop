import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {contains,overlaps} from '../site/city2d-rebuild-block.js';
import {districtWindow} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {settlementStreets} from '../site/city2d-rebuild-links.js';
import {streetRow} from '../site/city2d-grid.js';
import {models} from '../site/city2d-vehicles.js';
import {fleet} from '../site/city2d-fleet.js';
import {driveWater,waterHullClear,clearWaterAdmissionHull,clearManualWaterHull,waterSweepClear} from '../site/city2d-drive-ground.js';
import {waterIncidentAction,permittedWaterPose} from '../development/society/world63-vehicle-water.mjs';
import {installVehicleWaterMap,hasVehicleWaterMap,readVehicleWaterWorld,prepareVehicleWaterActionWorld,prepareVehicleWaterPresenceWorld} from '../development/society/world63-vehicle-water-map.mjs';
import {writeWaterFencedPresence,waterCommandFence} from '../development/society/world63-vehicle-water-presence-fence.mjs';

// The real existing map subset, not a synthetic coastline. The fixture
// contains the three original bridge records and eight measured blocks.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9560-11561-water.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={district:raw.district,around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()},footways:raw.footways};
const original=expand(region(simulate(0)),0,()=>{});
const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const releaseDigest='a'.repeat(64);
const dry={x:8031139,y:8323926,angle:0},wet={x:8031143,y:8323926,angle:0};
const districtAt=(x,y)=>districtWindow(x,y).includes(raw.district)?raw.district:null;
function verifiedReader(){
 let alive=true,actualPin=pin,loads=0,opens=0,missing=false;
 const view={get pin(){return actualPin},districtAt,isLegacy:()=>false,
   async district(id,expected){assert.deepEqual(expected,pin);assert.equal(id,raw.district);loads++;if(missing)throw Error('shard unavailable');return area}};
 const mapped=nativeProjection(view).streets(original);
 return {get loads(){return loads},get opens(){return opens},stop(){alive=false},switchPin(){actualPin={...pin,revision:'different'}},missing(){missing=true},
  install(db){return installVehicleWaterMap(db,{pin,releaseDigest,active:()=>alive},async()=>{opens++;return {view,original:mapped}})}};
}
function dbFixture(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(`CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INT,y INT,vehicle INT,seen INT);
 CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);`);
 const db={prepare(query){return {bind:(...args)=>({query,args})}},async batch(statements){
   sql.exec('BEGIN');
   try{const out=statements.map(s=>({results:sql.prepare(s.query).all(...s.args)}));sql.exec('COMMIT');return out}
   catch(e){sql.exec('ROLLBACK');throw e}
 }};
 return {db,sql};
}
function owner(){
 const {sql,db}=dbFixture();
 const user='qa-local-only',cid='CID-local',caravan={plate:'LOCAL',purchased:1,condition:100},generation=1;
 const body={cid,generation,caravan},detail={drive:{...dry,style:'compact'}};
 sql.prepare('INSERT INTO society_entities VALUES(?,?,?)').run('people',user,JSON.stringify(body));
 sql.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run(user,'alias','street',dry.x,dry.y,1,100);
 sql.prepare('INSERT INTO society_outfits VALUES(?,?)').run(user,JSON.stringify(detail));
 const read=()=>sql.prepare(`SELECT json_extract(e.body,'$.cid') AS cid,json_extract(e.body,'$.generation') AS generation,json_extract(e.body,'$.caravan') AS caravan,p.seen,json_extract(o.detail,'$.drive') AS drive FROM society_entities e JOIN society_presence p ON p.actor=e.entity_id JOIN society_outfits o ON o.actor=e.entity_id WHERE e.entity_id=?`).get(user);
 const sample=()=>({p:sql.prepare('SELECT * FROM society_presence WHERE actor=?').get(user),o:sql.prepare('SELECT * FROM society_outfits WHERE actor=?').get(user)});
 return {sql,db,user,body,read,sample};
}
test('one exact shared module instance and one physical D1 binding; no cross-binding/pin authority',async()=>{
 const a=dbFixture().db,b=dbFixture().db,r=verifiedReader(),r2=verifiedReader();
 assert.equal(hasVehicleWaterMap(a),false);assert.equal(await readVehicleWaterWorld(b,[wet]),null);
 r.install(a);r2.install(a);assert.equal(hasVehicleWaterMap(a),true);
 assert.ok(await readVehicleWaterWorld(a,[wet]));assert.equal(r.loads,1);assert.equal(r2.loads,0);
 assert.equal(hasVehicleWaterMap(b),false);assert.equal(await readVehicleWaterWorld(b,[wet]),null);
 assert.throws(()=>installVehicleWaterMap(a,{pin:{...pin,revision:'other'},releaseDigest,active:()=>true},async()=>{}));
 assert.throws(()=>installVehicleWaterMap(a,{pin,releaseDigest:'b'.repeat(64),active:()=>true},async()=>{}));
 r.switchPin();await assert.rejects(readVehicleWaterWorld(a,[wet]),/provider unavailable/);
 r2.install(b);r2.stop();await assert.rejects(readVehicleWaterWorld(b,[wet]),/not active/);
 const c=dbFixture().db,r3=verifiedReader();r3.install(c);r3.missing();
 await assert.rejects(readVehicleWaterWorld(c,[wet]),/shard unavailable/);
});
test('actual signed wet band, bridge and solid rails from the same provider, no arbitrary pose admission',async()=>{
 const {db}=dbFixture(),r=verifiedReader();r.install(db);
 const features=settlementStreets(raw.footways),world=await readVehicleWaterWorld(db,[dry,wet]);
 assert.ok(waterHullClear(world,models.compact,dry.x,dry.y,0));
 assert.equal(waterHullClear(world,models.compact,wet.x,wet.y,0),false);
 assert.ok(clearWaterAdmissionHull(world,models.compact,wet.x,wet.y,0));
 assert.equal(waterSweepClear(world,models.compact,dry,wet),false);
 let rails=0;
 for(const [i,j] of [[9560,11561],[9561,11561],[9560,11562]])for(const r of features.surface(i,j).rails){
  const x=r[0]+r[2]/2,y=r[1]+r[3]/2;if(Math.floor(x/840)!==i||streetRow(y)!==j)continue;
  assert.equal(driveWater(world.at(x,y),x,y),false);
  assert.equal(clearManualWaterHull(world,models.compact,x,y,0),false);
  rails++;
 }
 assert.equal(rails,6);
 // Verify the actual three certified bridge through-lanes end to end.
 const ground=streetGround(area,original);
 for(const [from,to,angle] of [[[9559,11561],[9560,11561],0],[[9560,11561],[9561,11561],0],[[9560,11561],[9560,11562],Math.PI/2]]){
  const route=ground.drive(from,to,{limit:256});assert.ok(route?.points?.length>=2);
  for(let k=1;k<route.points.length;k++){
   const [x,y]=route.points[k],a=route.points[k-1];
   assert.equal(waterSweepClear(world,models.compact,{x:a[0],y:a[1],angle},{x,y,angle}),true);
  }
 }
 const state={now:100000,firms:[],people:{}},user='local-driver',model=fleet.findIndex(row=>row[4]==='compact');
 const p=state.people[user]={caravan:{model,plate:'LOCAL·10000',purchased:1,condition:100}};
 const check=(v,msg)=>{if(!v)throw Error(msg)},spot=q=>({room:'street',style:'compact',vehicle:true,...q}),
  cmd=(op,more={})=>({op,plate:p.caravan.plate,purchased:1,revision:p.caravan.waterIncident?.revision??0,...more});
 const enter=cmd('enter',{from:dry,to:wet}),before=JSON.stringify(p.caravan);
 const mapped=await prepareVehicleWaterActionWorld(db,state,user,enter,spot(dry));
 assert.throws(()=>waterIncidentAction(state,p,{...enter,plate:'OTHER'},spot(dry),check,mapped));
 assert.throws(()=>waterIncidentAction(state,p,enter,{...spot(dry),vehicle:false},check,mapped));
 assert.throws(()=>waterIncidentAction(state,p,enter,spot({...dry,x:dry.x-10}),check,mapped));
 await assert.rejects(prepareVehicleWaterActionWorld(db,state,user,{...enter,to:{...wet,x:wet.x+40}},spot(dry)),/invalid water map move/);
 assert.equal(JSON.stringify(p.caravan),before);
 waterIncidentAction(state,p,enter,spot(dry),check,mapped);
 assert.equal(p.caravan.waterIncident.stage,'wading');assert.equal(p.caravan.condition,98);
 assert.ok(permittedWaterPose(p.caravan,'compact',wet));
 assert.equal(permittedWaterPose(p.caravan,'compact',{...wet,x:wet.x+40}),false);
 for(let n=0;n<2;n++){state.now+=200;const q=p.caravan.waterIncident.pose,a=cmd('step',{to:{...q,x:q.x+20}});
   waterIncidentAction(state,p,a,spot(q),check,await prepareVehicleWaterActionWorld(db,state,user,a,spot(q)));
 }
 assert.equal(p.caravan.waterIncident.stage,'stalled');assert.equal(p.caravan.condition,78);
 assert.equal(waterSweepClear(await prepareVehicleWaterPresenceWorld(db,wet,dry),models.compact,dry,wet),false);
 const saved=JSON.stringify(p.caravan);state.now+=500;const q=p.caravan.waterIncident.pose,a=cmd('step',{to:{...q,x:q.x+20}});
 assert.throws(()=>waterIncidentAction(state,p,a,spot(q),check,mapped));assert.equal(JSON.stringify(p.caravan),saved);
});
test('real isolated SQLite presence transaction atomically fences stale pose, title and generation',async()=>{
 const {db,sql,user,body,read,sample}=owner();
 const old=read(),detail={drive:{...wet,style:'compact'}},next={room:'street',...wet,vehicle:true,stamp:101,detail};
 assert.equal((await writeWaterFencedPresence(db,user,old,next)).alias,'alias');
 assert.equal(sample().p.x,wet.x);assert.deepEqual(JSON.parse(sample().o.detail),detail);
 const saved=sample();
 await assert.rejects(writeWaterFencedPresence(db,user,old,{...next,x:wet.x+9,stamp:102,detail:{drive:{x:111}}}),/changed/);
 assert.deepEqual(sample(),saved);
 const now=read();body.generation=2;
 sql.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify(body),user);
 await assert.rejects(writeWaterFencedPresence(db,user,now,{...next,stamp:103}),/changed/);assert.deepEqual(sample(),saved);
 const newGen=read();body.caravan.condition=98;
 sql.prepare('UPDATE society_entities SET body=? WHERE entity_id=?').run(JSON.stringify(body),user);
 await assert.rejects(writeWaterFencedPresence(db,user,newGen,{...next,stamp:104}),/changed/);assert.deepEqual(sample(),saved);
 await assert.rejects(writeWaterFencedPresence(db,'other',newGen,{...next,stamp:105}),/changed/);assert.deepEqual(sample(),saved);
});

test('real SQLite receipt guard refuses map-stale pose while retaining an unchanged fresh heartbeat',()=>{
 const {sql,user}=owner(),at={room:'street',...dry,vehicle:1,seen:100,style:'compact',angle:0};
 sql.prepare('UPDATE society_outfits SET detail=? WHERE actor=?').run(JSON.stringify({style:'compact',angle:0}),user);
 const fence=waterCommandFence(user,at,80);
 // This is the existing receipt-version conflict condition; the candidate
 // does not create or alter a production trigger or table.
 sql.exec(`CREATE TABLE society_world(version INT); INSERT INTO society_world VALUES(1);
 CREATE TABLE society_receipts(actor TEXT,version INT);
 CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN
 SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=COALESCE((SELECT version FROM society_world),0)+1;
 END;`);
 const post=()=>sql.prepare('INSERT INTO society_receipts VALUES(?, CASE WHEN '+fence.sql+' THEN 2 ELSE -1 END)').run(user,...fence.bind);
 sql.prepare('UPDATE society_presence SET seen=101 WHERE actor=?').run(user);post();
 sql.prepare('UPDATE society_presence SET x=?,seen=102 WHERE actor=?').run(wet.x,user);
 assert.throws(post,/society_conflict/);assert.equal(sql.prepare('SELECT count(*) AS n FROM society_receipts').get().n,1);
 sql.prepare('UPDATE society_presence SET x=?,seen=79 WHERE actor=?').run(dry.x,user);
 assert.throws(post,/society_conflict/);
 sql.prepare('UPDATE society_presence SET seen=103 WHERE actor=?').run(user);
 sql.prepare('UPDATE society_outfits SET detail=? WHERE actor=?').run(JSON.stringify({style:'sedan',angle:0}),user);
 assert.throws(post,/society_conflict/);
});

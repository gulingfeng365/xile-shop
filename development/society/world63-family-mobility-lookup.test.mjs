import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {badges,fleetPlate,quoteCar} from '../../site/city2d-fleet.js';
import {sandbox} from './preview.mjs';
import {localFamily,localFoot,testMembers} from './world63-family-mobility-fixture.mjs';
import {familyFleetSnapshot} from './world63-family-mobility-state.mjs';
import {familyLookupSchema,deliverySpace,hullRadius,readFleetWindow} from './world63-family-mobility-lookup.mjs';
import {prepareFamilyTrade,settleFamilyTrade,familyTradeAuthority} from './world63-family-mobility.mjs';

// Disposable index load. Deliberately no civil identity, income, users,
// households or accounts. These rows are not owners or issued vehicles.
const stress=`WITH RECURSIVE n(i) AS (VALUES(CAST(?1 AS INTEGER)) UNION ALL SELECT i+1 FROM n WHERE i<?2)
 INSERT INTO society_entities(kind,entity_id,revision,body)
 SELECT 'people','lookup-only-'||i,2,json_object('caravan',json_object(
  'city',0,'plate',?3||'·'||printf('%05d',i),'vehicleInstanceId','lookup-title-'||i,
  'vehicleParking',json_object('key','far-'||i,'pose',json_object('x',100000000+i*80,'y',5000)))) FROM n`;
const size=process.env.FAMILY_LOOKUP_STRESS==='1'?600000:4096;
function point(env,id,fields){
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run(id,JSON.stringify({caravan:fields}));
}
const scope=()=>({issueCity:0,deliveryCity:1,
 titles:[{plate:fleetPlate(0,3),vehicleInstanceId:'lookup-title-7'}],
 spaces:[{key:'far-6',pose:{x:-257,y:255}}]});
function observed(db,stats){
 return {prepare(sql){
  return {bind(...args){
   const query=db.prepare(sql).bind(...args);
   return {async all(){
    const out=await query.all();
    stats.push({sql,args,returned:out.results.length,read:out.meta?.rows_read,bytes:JSON.stringify(out.results).length});
    return out;
   }};
  }};
 }};
}
async function expectWindow(db,n,stats){
 const out=await readFleetWindow(observed(db,stats),2,['buyer'],scope());
 assert.deepEqual(out.map(r=>r.id).sort(),[3,6,7,n].map(k=>'lookup-only-'+k).sort());
 assert.ok(stats.at(-1).bytes<2000);
}

test('every lookup uses the original table and its candidate indexes, including the highest valid issuer serial',async t=>{
 const f=sandbox();t.after(()=>f.db.close());
 f.db.exec("INSERT INTO society_world VALUES(1,2,'{}')");
 f.db.prepare(stress).run(1,size,badges[0]);
 for(const sql of familyLookupSchema)f.db.exec(sql);
 const stats=[];
 await expectWindow(f.XILE_DB,size,stats);
 const [{sql,args}]=stats;
 const plan=f.db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(r=>r.detail);
 for(const index of familyLookupSchema){
  const key=index.split(' ')[2];
  assert.ok(plan.some(detail=>detail.includes('INDEX '+key)),key+' missing from '+plan.join(' / '));
 }
 assert.ok(!plan.some(d=>d.startsWith('SCAN society_entities')||d.endsWith('(kind=?)')&&d.includes('sqlite_autoindex_')));
 assert.equal(f.db.prepare('SELECT count(*) n FROM users').get().n,0);
 t.diagnostic(JSON.stringify({rows:size,indexes:familyLookupSchema.length,returned:stats[0].returned,bytes:stats[0].bytes}));
});

test('edge tiles, negative coordinates, distant keys, misshapen positions, stale heads and dense areas',async t=>{
 const f=sandbox();t.after(()=>f.db.close());
 f.db.exec("INSERT INTO society_world VALUES(1,2,'{}')");
 for(const sql of familyLookupSchema)f.db.exec(sql);
 const loc=(key,x,y)=>({vehicleParking:{key,pose:{x,y}}});
 const a=-257,b=255,R=hullRadius;
 for(const [i,x,y] of [[0,a-R,b],[1,a+R,b],[2,a,b-R],[3,a,b+R],[4,a-R-1,b],[5,a,b+R+1]])
  point(f,'adjacent'+i,loc('other'+i,x,y));
 point(f,'far',loc('far-6',500000,500000));
 point(f,'unlocated',{city:1});
 point(f,'other-city',{city:3});
 const get=(version=2)=>readFleetWindow(f.XILE_DB,version,['buyer'],scope());
 const names=(await get()).map(v=>v.id).sort();
 assert.deepEqual(names,['adjacent0','adjacent1','adjacent2','adjacent3','far','unlocated']);
 await assert.rejects(get(1),/世界快照/);
 point(f,'invalid',loc('x',null,1));
 await assert.rejects(get(),/登记位置/);
 f.db.exec("DELETE FROM society_entities WHERE entity_id='invalid'");
 for(let i=1;i<=257;i++)point(f,'packed'+i,loc('overflow'+i,a+i,b));
 await assert.rejects(get(),/过多/);
});

const world=expand(region(simulate(0)),0,()=>{});
const order={type:'registerCar',model:1,city:0,price:quoteCar(1).total};
async function sample(t){
 const f=sandbox();t.after(()=>f.db.close());
 const {ids,head}=await localFamily(f);
 for(const sql of familyLookupSchema)f.db.exec(sql);
 const uid=ids[0],balance=()=>f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
 const buyer=async()=>({...head(),uid,request:'one',owner:testMembers[0],world,kind:'private',peers:[],
   motion:await localFoot(f,uid,world)});
 const trade=async()=>settleFamilyTrade(f.XILE_DB,await buyer(),order,familyTradeAuthority);
 const title=()=>JSON.parse(f.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(uid).body).caravan;
 return {f,head,uid,buyer,trade,balance,title};
}
const far={key:'remote',pose:{x:100000000,y:5000}};
test('physical delivery checks the real depot, a remote issuer serial and unlocated same-city titles',async t=>{
 const {f,uid,trade,balance,title}=await sample(t);
 const plates=[fleetPlate(0,99999),fleetPlate(0,100000),fleetPlate(1,200000),badges[0]+'·0123456',
  badges[0]+'·9007199254740992',badges[0]+'·222222.0'];
 for(const [i,plate] of plates.entries())point(f,'far'+i,{plate,city:1,vehicleParking:far});
 const space=deliverySpace(world,0,1);
 point(f,'national',{plate:fleetPlate(62,7654321),city:0,vehicleParking:far});
 const remote=await readFleetWindow(f.XILE_DB,2,[uid],{issueCity:62});
 assert.equal(remote[0]?.id,'national');
 const row=await familyFleetSnapshot(f.XILE_DB,[uid],[8],()=>({issueCity:0,deliveryCity:0,spaces:[space]}));
 assert.deepEqual(Object.keys(row.state.people),[uid,'far1']);
 assert.throws(()=>row.write('far1'));
 point(f,'unknown',{city:0});
 await assert.rejects(trade(),/旧车停放/);
 f.db.exec("DELETE FROM society_entities WHERE entity_id='unknown'");
 point(f,'across',{city:1,vehicleParking:{key:'different',pose:{...space.pose,x:space.pose.x+space.radius}}});
 await assert.rejects(trade(),/占用/);
 f.db.exec("DELETE FROM society_entities WHERE entity_id='across'");
 point(f,'duplicate-space',{city:1,vehicleParking:{...far,key:space.key}});
 await assert.rejects(trade(),/占用/);
 assert.equal(balance(),500000);
 f.db.exec("DELETE FROM society_entities WHERE entity_id='duplicate-space'");
 await trade();
 assert.equal(title().plate,fleetPlate(0,100001));
 assert.equal(balance(),500000-order.price);
});

test('another holder taking the just-issued UUID, plate or parking key before posting rolls back the entire bank batch',async t=>{
 const {f,head,uid,buyer,balance,title}=await sample(t);
 const db=f.XILE_DB;
 let assigned;
 const tapped={...db,prepare(sql){
  const stmt=db.prepare(sql);
  if(!sql.includes('INSERT OR REPLACE INTO society_entities'))return stmt;
  return {bind(...values){
   const entry=JSON.parse(values[1]).find(([kind,id])=>kind==='people'&&id===uid);
   if(entry)assigned=JSON.parse(entry[2]).caravan;
   return stmt.bind(...values);
  }};
 }};
 for(const key of ['vehicleInstanceId','plate','vehicleParking']){
  const batch=await prepareFamilyTrade(tapped,await buyer(),order);
  assert.ok(assigned?.[key]);
  point(f,'late',{vehicleParking:far,[key]:assigned[key]});
  assert.throws(()=>db.batch(batch),/NOT NULL/);
  assert.equal(head().worldVersion,2);assert.equal(title(),undefined);assert.equal(balance(),500000);
  assert.equal(f.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(uid).n,0);
  f.db.exec("DELETE FROM society_entities WHERE entity_id='late'");
 }
});

if(process.env.MINIFLARE_MODULE)test('Workerd D1 reads a bounded set as the remote title index grows',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
  d1Persist:false,d1Databases:{DB:'family-lookup'}});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB'),f=sandbox();
 t.after(()=>f.db.close());
 const spec=f.db.prepare("SELECT sql FROM sqlite_master WHERE name IN ('society_world','society_entities','society_changes') ORDER BY rowid").all();
 await db.batch([...spec.map(r=>r.sql),"INSERT INTO society_world VALUES(1,2,'{}')",...familyLookupSchema].map(sql=>db.prepare(sql)));
 const stats=[];
 let next=1;
 for(const n of [256,16384]){
  while(next<=n){
   const end=Math.min(n,next+1023);
   await db.prepare(stress).bind(next,end,badges[0]).run();
   next=end+1;
  }
  await expectWindow(db,n,stats);
  const {read,returned,bytes}=stats.at(-1);
  t.diagnostic(JSON.stringify({rows:n,read,returned,bytes}));
  assert.ok(Number.isSafeInteger(read)&&read>0&&read<128);
 }
 assert.ok(stats[1].read<=stats[0].read+8);
});

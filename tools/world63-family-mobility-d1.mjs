// Explicitly isolated Workerd D1. No CF account, network route, remote DB or
// runtime storage path is accepted. Populate exclusively from sandbox().
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {sandbox} from '../development/society/preview.mjs';
import {drivingScene,start,world} from '../development/society/world63-family-mobility-driving-fixture.mjs';
import {familyFleetSnapshot} from '../development/society/world63-family-mobility-state.mjs';
import {testMembers} from '../development/society/world63-family-mobility-fixture.mjs';
import {readFamily,familyTradeAuthority,settleFamilyTrade} from '../development/society/world63-family-mobility.mjs';
import {familyDriveAuthority as driveAuthority,familyDriveCommand,recordFamilyMotion,resumeFamilyDrive}
 from '../development/society/world63-family-mobility-driving.mjs';
import {initializeFormalPlayerMotion,stepFormalPlayerMotion,formalMotionEncounterAuthority} from '../development/society/world63-formal-motion-encounter.mjs';
import {chooseRegisteredDepotBay} from '../site/city2d-depot-bays.js';
import {quoteCar} from '../site/city2d-fleet.js';
import {presence} from '../development/society/presence.mjs';

if(!process.env.MINIFLARE_MODULE)throw Error('Set MINIFLARE_MODULE to the local Miniflare module file');
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
 modules:true,script:'export default {fetch(){return new Response(null,{status:404})}}',
 d1Persist:false,d1Databases:{DB:'family-test'}});
const fixture=sandbox();

// Transfer an isolated starting snapshot, then install the original triggers
// exactly as defined. Do not replay startup writes or copy session tokens.
async function initialize(db){
 const sql=fixture.db;
 const schema=sql.prepare("SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
 const tables=schema.filter(s=>s.type==='table');
 await db.batch(tables.map(t=>db.prepare(t.sql)));
 for(const {name} of tables){
  if(name==='sessions'||name==='anchor')continue;
  assert.match(name,/^[A-Za-z0-9_]+$/);
  const rows=sql.prepare('SELECT * FROM '+name).all();
  if(!rows.length)continue;
  const cols=Object.keys(rows[0]);
  const select=cols.map(k=>"json_extract(value,'$."+k+"')").join(',');
  const insert='INSERT INTO '+name+'('+cols.join(',')+') SELECT '+select+' FROM json_each(?)';
  for(let i=0;i<rows.length;i+=160)await db.prepare(insert).bind(JSON.stringify(rows.slice(i,i+160))).run();
 }
 await db.batch(schema.filter(s=>s.type!=='table').map(t=>db.prepare(t.sql)));
}

try{
 const scene=await drivingScene(fixture);
 const db=await mf.getD1Database('DB');
 await initialize(db);
 const env={XILE_DB:db};
 const get=(sql,...p)=>db.prepare(sql).bind(...p).first();
 const run=(sql,...p)=>db.prepare(sql).bind(...p).run();
 const version=async()=> (await get('SELECT version FROM society_world WHERE singleton=1')).version;
 const balance=async id=>(await get('SELECT deposit FROM bank_accounts WHERE user_id=?',id)).deposit;
 const title=async uid=>JSON.parse((await get("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?",uid)).body).caravan;
 async function frame(i,actor=i){
  const q=scene.frame(i,actor);
  q.worldVersion=await version();
  q.licence.worldVersion=q.worldVersion;
  return {...q,nowMs:Date.now()};
 }
 async function foot(i,point){
  const q=await frame(i);
  const readApprovedAnchor=p=>({...p,kind:'approved-test-anchor',position:point,receiptId:crypto.randomUUID(),
   topologyHash:q.topologyHash});
  const made=await initializeFormalPlayerMotion(env,{uid:q.uid,requestId:crypto.randomUUID()},q,
   {readApprovedAnchor},formalMotionEncounterAuthority);
  assert.ok(made.ok,made.code);
  await presence(db,q.uid,{room:'street',x:point[0],y:point[1]},q.nowMs,q.worldMs);
 }
 assert.equal((await readFamily(db,await frame(0))).members.length,3);
 const [owner,borrower,buyer]=scene.ids;
 const entities=(await get('SELECT count(*) n FROM society_entities')).n;
 let queryStats;
 // Only add counters to the actual D1 result. No fake rows or statements.
 const measured={prepare(sql){
  const prepared=db.prepare(sql);
  return {bind(...params){
   const bound=prepared.bind(...params);
   return {async all(){
    const value=await bound.all();
    queryStats={rowsRead:value.meta.rows_read,returned:value.results.length,bytes:Buffer.byteLength(JSON.stringify(value.results))};
    return value;
   }};
  }};
 }};
 const snapshot=await familyFleetSnapshot(measured,[buyer],[8]);
 assert.equal(snapshot.state.people[owner].caravan.vehicleInstanceId,scene.vehicleId);
 assert.equal(snapshot.state.people[borrower],undefined);
 assert.ok(queryStats.returned<entities&&queryStats.rowsRead<entities);
 const gate=chooseRegisteredDepotBay(world,{city:0,model:1}).pickup.door;
 await foot(2,[Math.round(gate.x),Math.round(gate.y)]);
 const price=quoteCar(1).total;
 const buy={type:'registerCar',model:1,city:0,price};
 const trade=async(command=buy)=>{
  const q=await frame(2);
  return settleFamilyTrade(db,{...q,kind:'private',world,peers:[],request:'purchase',motion:q,owner:testMembers[2]},
   command,familyTradeAuthority);
 };
 await run('UPDATE bank_accounts SET frozen=1 WHERE user_id=?',buyer);
 const initial=await balance(buyer);
 await assert.rejects(trade(),/society_bank/);
 assert.equal(await balance(buyer),initial);
 assert.equal(await title(buyer),undefined);
 assert.equal(await version(),2);
 await run('UPDATE bank_accounts SET frozen=0 WHERE user_id=?',buyer);
 // A bank failure may outlive the original two-second door proof. The
 // next attempt gets an ordinary hold receipt at the identical point.
 const retry=await frame(2);
 const {seq}=await get('SELECT seq FROM world63_formal_motion_heads WHERE subject_key=?',buyer);
 const fresh=await stepFormalPlayerMotion(env,buyer,{expectedSeq:seq,requestId:crypto.randomUUID(),direction:'hold'},
  retry,formalMotionEncounterAuthority);
 assert.ok(fresh.ok,fresh.code);
 const pair=await Promise.all([trade(),trade()]).catch(async error=>{
  const lag=await get("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER)-real_ms lag FROM world63_formal_motion_heads WHERE subject_key=?",buyer);
  console.warn('door proof age (ms)',lag.lag,'world version',await version());
  throw error;
 });
 assert.deepEqual(pair.map(r=>r.replayed).sort(),[false,true]);
 assert.equal(await balance(buyer),initial-price);
 assert.equal(await version(),3);
 const purchased=await title(buyer);
 assert.equal(purchased.vehicleParking.status,'parked');
 assert.equal((await trade()).replayed,true);
 await assert.rejects(trade({...buy,price:0}),/订单号/);
 assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id='purchase'",buyer)).n,1);
 const grant=async()=>{
  const q=await frame(1,0);
  return familyDriveCommand(db,q,{op:'grant',request:q.grant},driveAuthority);
 };
 const grants=await Promise.all([grant(),grant()]);
 assert.deepEqual(grants.map(v=>v.replayed).sort(),[false,true]);
 const door=[start.x,start.y+35];
 await foot(1,door);
 const command=async op=>familyDriveCommand(db,await frame(1),{op,request:'family-'+op},driveAuthority);
 await command('preparePickup');
 await assert.rejects(run("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=?",owner),
  /family_vehicle_busy/);
 const sample=async point=>{
  const q=await frame(1);
  await presence(db,borrower,{room:'street',vehicle:true,driving:true,style:'compact',...point},q.nowMs,q.worldMs,()=>null);
 };
 await sample(start);await command('depart');
 const next={...start,x:start.x+4};
 await sample(next);
 const stamp=await frame(1);
 const steps=await Promise.allSettled([recordFamilyMotion(db,stamp,0,driveAuthority),recordFamilyMotion(db,stamp,0,driveAuthority)]);
 assert.equal(steps.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(steps.map(r=>r.reason?.message)));
 const resumed=await resumeFamilyDrive(db,await frame(1),driveAuthority);
 assert.deepEqual(resumed.pose,next);
 assert.equal(resumed.sequence,1);
 assert.equal((await title(owner)).vehicleInstanceId,scene.vehicleId);
 assert.equal(await title(borrower),undefined);
 assert.equal((await title(buyer)).vehicleInstanceId,purchased.vehicleInstanceId);
 assert.equal(await balance(buyer),initial-price);
 assert.equal(await balance(borrower),initial);
 assert.equal(await balance(owner),initial);
 console.log(JSON.stringify({runtime:'workerd D1',entities,queryStats,frozenRollback:true,charges:1,grantReceipts:1,
  concurrentMotionCommits:1,sameTitle:true,ownerLock:true,borrowerTitles:0,version:await version()}));
}finally{
 fixture.db.close();
 await mf.dispose();
}

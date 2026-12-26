// Offline, synthetic-only operator. Never accepts a seed path, actor, proof,
// existing society or session. Never creates a database, binding or account.
import assert from 'node:assert/strict';
import {householdTrial,action,travel,nativeShift} from '../development/society/world63-household-demand-fixture.mjs';
import {approvedHouseholdOwner} from '../development/society/world63-household-demand-family.mjs';
import {openHouseholdDemand} from '../development/society/world63-household-demand-owner.mjs';
import {householdScope,householdCatalog,managedHouseholdTable} from '../development/society/world63-household-demand-gateway.mjs';

const tables=['users','bank_accounts','anchor','society_world','society_entities','society_receipts'];
const guards=['society_guard','society_post','society_bank_history','society_changes'];
const {pilotId,epoch,mode}=householdScope;
const meta=`CREATE TABLE household_trial_meta(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),pilot_id TEXT NOT NULL,epoch TEXT NOT NULL,mode TEXT NOT NULL,
 actor TEXT NOT NULL REFERENCES users(id),proof TEXT NOT NULL CHECK(json_valid(proof)),
 frames TEXT NOT NULL CHECK(json_valid(frames)))`;
const receipt=`CREATE TRIGGER household_receipt_guard BEFORE INSERT ON society_receipts
 BEGIN
  SELECT RAISE(ABORT,'household boundary') WHERE NOT (${householdCatalog})
   OR (SELECT count(*) FROM users)!=4 OR (SELECT count(*) FROM bank_accounts)!=4
   OR NOT EXISTS(SELECT 1 FROM household_trial_meta m,json_each(m.frames) f
    WHERE m.pilot_id='${pilotId}' AND m.epoch='${epoch}' AND m.mode='${mode}' AND m.actor=NEW.actor
     AND json_extract(f.value,'$.version')=NEW.version-1 AND json_extract(f.value,'$.clock.worldMs')=NEW.world_ms
     AND json_extract(f.value,'$.operation')=json_extract(NEW.command,'$.householdDemand.intent.operation')
     AND json_extract(NEW.command,'$.householdDemand.epoch')=m.epoch
     AND json_extract(NEW.command,'$.householdDemand.intent.requestId')=NEW.request_id);
 END`;
const seal=(name,op)=>`CREATE TRIGGER ${name} BEFORE ${op} ON household_trial_meta
 BEGIN SELECT RAISE(ABORT,'household proof locked'); END`;

function capture(source){
 const result=[];
 const add=(sql,...params)=>result.push({sql,params});
 const schema=name=>source.prepare('SELECT sql FROM sqlite_master WHERE name=?').get(name).sql;
 for(const table of tables){
  add(schema(table));
  // Copy only the original synthetic tables and data. No sessions, orders,
  // website credentials, formal records or separate finance implementation.
  const columns=source.prepare('PRAGMA table_info('+table+')').all().map(x=>x.name);
  const fields=columns.map((_,i)=>"json_extract(value,'$["+i+"]')").join(',');
  const insert='INSERT INTO '+table+' SELECT '+fields+' FROM json_each(?)';
  let rows=[],bytes=0;
  const flush=()=>{if(rows.length)add(insert,JSON.stringify(rows));rows=[];bytes=0};
  for(const row of source.prepare('SELECT * FROM '+table).iterate()){
   const values=columns.map(k=>row[k]),cost=Buffer.byteLength(JSON.stringify(values))+1;
   if(cost>64000)throw Error('oversized household row');
   if(bytes+cost>64000)flush();
   rows.push(values);bytes+=cost;
  }
  flush();
 }
 // Receipts already posted during the native shift must not debit/credit
 // the imported closing balance a second time. Install the triggers last.
 for(const name of guards)add(schema(name));
 return result;
}

export async function prepareHouseholdTrial(){
 const t=await householdTrial();
 try{
  const owner=openHouseholdDemand(t,approvedHouseholdOwner);
  assert.equal((await travel(t,owner,'depart')).journey.phase,'at-work');
  assert.equal(await nativeShift(t,owner),12);
  const source=t.env.db;
  assert.equal(source.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.actor).deposit,24);
  const statements=capture(source),frames=[];
  let v=await owner.view();
  assert.equal(v.paidIncomeToday,12);assert.equal(v.journey.phase,'at-work');
  // Rehearse the complete journey once, keeping the original approved input
  // clock samples only. The Worker recalculates every movement and purchase.
  for(let n=0;n<32;n++){
   const stage=v.journey.phase;
   const operation=({'at-work':'counter','to-counter':'walk','at-counter':'checkout',purchased:'return',
    returning:'walk',home:'consume',consumed:null})[stage];
   assert.notEqual(operation,undefined);
   if(operation==='walk')t.elapse(stage==='to-counter'?12000:192000);
   frames.push({version:v.version,operation,clock:structuredClone(t.clock)});
   if(!operation)break;
   v=await action(owner,operation,v);
  }
  assert.equal(v.journey.phase,'consumed');assert.equal(v.energy,95);
  assert.equal(source.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(t.actor).deposit,6);
  statements.push({sql:meta,params:[]},
   {sql:'INSERT INTO household_trial_meta VALUES(1,?,?,?,?,?,?)',
    params:[pilotId,epoch,mode,t.actor,JSON.stringify(t.proof),JSON.stringify(frames)]},
   ...[receipt,seal('household_proof_locked','UPDATE'),seal('household_proof_kept','DELETE')].map(sql=>({sql,params:[]})));
  return {statements,initialVersion:frames[0].version,steps:frames.length-1};
 }finally{t.close()}
}
export async function initializeApprovedHouseholdStore({db,actualId,approvedId,existingD1Ids,approved}={}){
 const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
 if(approved!==true||!uuid(actualId)||!uuid(approvedId)||actualId.toLowerCase()!==approvedId.toLowerCase()||
   !/[1-9a-f]/i.test(actualId)||!Array.isArray(existingD1Ids)||!existingD1Ids.length||
   !existingD1Ids.every(id=>uuid(id)&&id.toLowerCase()!==actualId.toLowerCase())||!db?.prepare||!db?.batch)
  throw Error('separate approved D1 required');
 const foreign=await db.prepare(`SELECT count(*) AS n FROM sqlite_master WHERE lower(name) NOT GLOB 'sqlite_*'
  AND lower(name)!='_cf_metadata' AND NOT ${managedHouseholdTable}`).first();
 if(foreign?.n!==0)throw Error('new blank household D1 required');
 const {statements,initialVersion,steps}=await prepareHouseholdTrial();
 const batch=statements.map(({sql,params})=>params.length?db.prepare(sql).bind(...params):db.prepare(sql));
 const result=await db.batch(batch);
 if(result.length!==batch.length||result.some(x=>!x.success))throw Error('household provisioning failed');
 const check=await db.prepare(`SELECT 1 AS ok WHERE ${householdCatalog}`).first();
 if(check?.ok!==1)throw Error('household schema mismatch');
 return {pilotId,epoch,mode,initialVersion,steps,statements:batch.length};
}

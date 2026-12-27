// Node-only experimental register. Always creates a fresh PRIVATE SQLite :memory:
// database. No database/path/binding injection, Worker import or migration API.
import {DatabaseSync} from 'node:sqlite';
import {byCity} from '../../site/city2d-employment.js';
const tag='synthetic-occupation-npc-pilot-v1',auth='synthetic-npc-identity-only';
const integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const slug=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,100}$/.test(v);
const fail=code=>({ok:false,code});
const districts=new Map(byCity.flatMap(rows=>rows.filter(r=>r.sector===0).map(r=>[r.id,r.city])));
const validGeo=(id,city)=>districts.has(id)&&districts.get(id)===city;
const fixtureCid=x=>x===null||(slug(x)&&(x.startsWith('fixture:')||x.startsWith('npc-pilot:')));
const validIndex=x=>integer(x)&&Number.isSafeInteger(Math.floor(x/5)*5+4);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function createSyntheticNpcIdentityPilot(options={}){
 if(options.authorization!==auth||!slug(options.epochId)||!options.epochId.startsWith('synthetic.')||
   !integer(options.worldVersion,1)||Object.keys(options).some(k=>!['authorization','epochId','worldVersion'].includes(k)))
  throw new Error('explicit synthetic authorization and new in-memory database only');
 const db=new DatabaseSync(':memory:'),epoch=options.epochId;
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE head(id INTEGER PRIMARY KEY CHECK(id=1),epoch TEXT NOT NULL,version INTEGER NOT NULL);
 CREATE TABLE npcs(i INTEGER PRIMARY KEY,catalog_id TEXT NOT NULL UNIQUE,city INTEGER NOT NULL,sector INTEGER NOT NULL,
 firm INTEGER NOT NULL,work_district TEXT,revision INTEGER NOT NULL,cid TEXT UNIQUE,gen INTEGER,
 home TEXT,origin TEXT,evidence_id TEXT);
 CREATE TABLE players(uid TEXT PRIMARY KEY,cid TEXT UNIQUE NOT NULL);
 CREATE TABLE evidence(id TEXT PRIMARY KEY,i INTEGER NOT NULL REFERENCES npcs(i),payload TEXT NOT NULL);
 CREATE TABLE receipts(id TEXT PRIMARY KEY,i INTEGER NOT NULL REFERENCES npcs(i),args TEXT NOT NULL,result TEXT NOT NULL);`);
 db.prepare('INSERT INTO head VALUES(1,?,?)').run(epoch,options.worldVersion);
 const head=()=>db.prepare('SELECT epoch,version FROM head WHERE id=1').get();
 const raw=i=>db.prepare('SELECT * FROM npcs WHERE i=?').get(i);
 const proof=id=>{const row=db.prepare('SELECT payload FROM evidence WHERE id=?').get(id);return row?JSON.parse(row.payload):null};
 const player=cid=>db.prepare('SELECT 1 present FROM players WHERE cid=?').get(cid);
 const actorWithCid=cid=>db.prepare('SELECT i FROM npcs WHERE cid=?').get(cid);
 const publicRow=r=>r&&{scope:tag,synthetic:true,formal:false,epochId:epoch,index:r.i,id:r.catalog_id,cid:r.cid,
  generation:r.gen,revision:r.revision,originDistrictId:r.origin,homeDistrictId:r.home,
  workplace:{city:r.city,districtId:r.work_district,sector:r.sector,firmId:r.firm},
  civilVerified:r.evidence_id!==null,assignmentVerified:false,formalPresence:false,dispatchEligible:false};
 // A successful idempotent receipt makes NO new mutation, fee or revision.
 // Use rollback for all unsuccessful decisions, even when no changes occurred.
 function tx(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const r=fn();db.exec(r.ok?'COMMIT':'ROLLBACK');return r}
  catch(e){db.exec('ROLLBACK');if(String(e.message).includes('constraint'))return fail('uniqueness-conflict');throw e}
 }
 function enrollNpc(v={}){
  if(v.source!=='synthetic-fixture-npc'||v.kind!=='npc'||v.epochId!==epoch||v.uid!==undefined||
   !validIndex(v.index)||v.id!=='civic-'+v.index||!integer(v.revision,1)||v.revision>head().version||
   !integer(v.firmId)||v.firmId!==Math.floor(v.index/5)||!integer(v.city)||v.city>=63||!integer(v.sector)||v.sector>=12||
   (v.index<3780&&(v.city!==Math.floor(v.index/60)||v.sector!==v.firmId%12))||
   (v.workplaceDistrictId!=null&&!validGeo(v.workplaceDistrictId,v.city))||
   !fixtureCid(v.cid??null)||(v.generation!=null&&!integer(v.generation,1)))return fail('invalid-existing-npc');
  return tx(()=>{
   if(raw(v.index))return fail('npc-already-enrolled');
   if(v.cid&&(player(v.cid)||actorWithCid(v.cid)))return fail('cid-conflict');
   db.prepare('INSERT INTO npcs(i,catalog_id,city,sector,firm,work_district,revision,cid,gen) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(v.index,v.id,v.city,v.sector,v.firmId,v.workplaceDistrictId??null,v.revision,v.cid??null,v.generation??null);
   return {ok:true,record:publicRow(raw(v.index))};
  });
 }
 function reserveSyntheticPlayer({source,uid,cid}={}){
  if(source!=='synthetic-fixture-player'||!slug(uid)||!fixtureCid(cid)||!cid)return fail('invalid-player-fixture');
  return tx(()=>{if(actorWithCid(cid)||player(cid))return fail('cid-conflict');db.prepare('INSERT INTO players VALUES(?,?)').run(uid,cid);return {ok:true}});
 }
 function recordCivilEvidence(v={}){
  // This separately seeded civil fixture is not produced from a workplace or a
  // rendering slot. Birthplace is OPTIONAL and must carry its own source.
  if(v.source!=='synthetic-independent-civil-register'||!slug(v.proofId)||v.epochId!==epoch||
   !validIndex(v.index)||v.id!=='civic-'+v.index||!integer(v.npcRevision,1)||
   !integer(v.proofRevision,1)||!integer(v.generation,1)||!fixtureCid(v.existingCid??null)||
   v.residenceSource!=='synthetic-residence-register'||!validGeo(v.homeDistrictId,v.homeCity)||
   (v.originDistrictId!=null? v.originSource!=='synthetic-birth-register'||!validGeo(v.originDistrictId,v.originCity):
     v.originSource!=null||v.originCity!=null)||v.kind!=='npc'||v.uid!==undefined)return fail('civil-evidence-required');
  const payload={proofId:v.proofId,index:v.index,id:v.id,epochId:epoch,npcRevision:v.npcRevision,proofRevision:v.proofRevision,
   generation:v.generation,existingCid:v.existingCid??null,homeDistrictId:v.homeDistrictId,originDistrictId:v.originDistrictId??null};
  return tx(()=>{const person=raw(v.index);if(!person||person.catalog_id!==v.id)return fail('missing-roster-evidence');
   const old=proof(v.proofId);if(old)return same(old,payload)?{ok:true,replay:true}:fail('proof-conflict');
   db.prepare('INSERT INTO evidence VALUES(?,?,?)').run(v.proofId,v.index,JSON.stringify(payload));return {ok:true};
  });
 }
 function activate(v={}){
  if(v.authorization!==auth||v.epochId!==epoch||!validIndex(v.index)||!slug(v.requestId)||!slug(v.proofId)||
   !integer(v.expectedVersion,1)||!integer(v.expectedNpcRevision,1)||!integer(v.proofRevision,1))return fail('invalid-grant');
  const args=JSON.stringify([epoch,v.index,v.expectedVersion,v.expectedNpcRevision,v.proofId,v.proofRevision]);
  return tx(()=>{
   const h=head(),n=raw(v.index),ev=proof(v.proofId);
   if(!n||!ev||ev.index!==v.index||ev.id!==n.catalog_id||ev.epochId!==epoch||ev.proofRevision!==v.proofRevision)return fail('missing-civil-evidence');
   const old=db.prepare('SELECT args,result FROM receipts WHERE id=?').get(v.requestId);
   if(old){
    if(old.args!==args)return fail('receipt-conflict');
    const saved=JSON.parse(old.result);if(!n.evidence_id||!same(publicRow(n),saved.record))return fail('receipt-stale');
    return {...saved,replay:true};
   }
   if(h.version!==v.expectedVersion||n.revision!==v.expectedNpcRevision||ev.npcRevision!==n.revision)return fail('stale-revision');
   if(n.evidence_id!==null)return fail('already-bound');
   if(n.gen!==null&&n.gen!==ev.generation)return fail('generation-conflict');
   if(n.cid!==null&&ev.existingCid!==n.cid)return fail('existing-cid-conflict');
   // A CID may be newly generated only after a real fixture row AND a separate
   // civil identity/residence record agree. Namespace can never be an official CID.
   const cid=n.cid??ev.existingCid??('npc-pilot:'+epoch+':'+v.index+':g'+ev.generation);
   const owner=actorWithCid(cid);if(player(cid)||(owner&&owner.i!==v.index))return fail('cid-conflict');
   if(!Number.isSafeInteger(h.version+1)||!Number.isSafeInteger(n.revision+1))return fail('revision-overflow');
   const changed=db.prepare('UPDATE npcs SET cid=?,gen=?,origin=?,home=?,evidence_id=?,revision=revision+1 WHERE i=? AND revision=? AND evidence_id IS NULL')
    .run(cid,ev.generation,ev.originDistrictId,ev.homeDistrictId,ev.proofId,n.i,n.revision).changes;
   if(changed!==1||db.prepare('UPDATE head SET version=version+1 WHERE id=1 AND epoch=? AND version=?').run(epoch,h.version).changes!==1)return fail('cas-conflict');
   const result={ok:true,replay:false,worldVersion:h.version+1,record:publicRow(raw(n.i))};
   db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(v.requestId,n.i,args,JSON.stringify(result));return result;
  });
 }
 return Object.freeze({scope:tag,enrollNpc,recordCivilEvidence,reserveSyntheticPlayer,activate,
  read:index=>validIndex(index)?publicRow(raw(index))??null:null,
  head:()=>({epochId:head().epoch,worldVersion:head().version}),close:()=>db.close()});
}

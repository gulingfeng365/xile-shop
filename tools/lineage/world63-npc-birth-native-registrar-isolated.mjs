// Private isolated NPC registrar producer. This file is never imported by the
// World63 router. Observations must pre-exist in the trusted test registrar;
// an HTTP payload may select an observation but cannot invent it.
import {randomUUID} from 'node:crypto';
const route='/__npc_qa/record-occurred-birth';
const mode='isolated-npc-registration-native-v1';
const id=q=>typeof q==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(q);
const int=q=>Number.isSafeInteger(q)&&q>=0;
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});

export function makeIsolatedNpcRegistrar({db,authority,scope}={}){
 if(scope!==mode||typeof authority!=='function'||db.prepare('PRAGMA database_list').all().some(r=>r.file))
  throw Error('isolated ephemeral registrar required');
 db.exec(`
  CREATE TABLE IF NOT EXISTS registrar_head(world TEXT NOT NULL,epoch TEXT NOT NULL,version INTEGER NOT NULL,
   through INTEGER NOT NULL,last_ms INTEGER NOT NULL,PRIMARY KEY(world,epoch));
  CREATE TABLE IF NOT EXISTS registrar_observation(id TEXT PRIMARY KEY,world TEXT NOT NULL,epoch TEXT NOT NULL,
   source_seq INTEGER NOT NULL,city TEXT NOT NULL,occurred_ms INTEGER NOT NULL,family_ref TEXT NOT NULL,
   fact TEXT NOT NULL,custody TEXT NOT NULL,UNIQUE(world,epoch,source_seq));
 `);
 // registrar_event is the same already-existing input schema of isolated 9bc.
 const observed=db.prepare('SELECT * FROM registrar_observation WHERE id=? AND world=? AND epoch=?');
 const find=db.prepare('SELECT id,source_sequence,cid FROM registrar_event WHERE id=? AND world=? AND epoch=?');
 const head=db.prepare('SELECT version,through,last_ms FROM registrar_head WHERE world=? AND epoch=?');
 const compare=db.prepare('UPDATE registrar_head SET version=?,through=?,last_ms=? WHERE world=? AND epoch=? AND version=? AND through=?');
 const issue=db.prepare('INSERT INTO registrar_event VALUES(?,?,?,?,?,?,?,?,?,?)');
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!==route||url.search)
   return reply({code:'isolated-only'},404);
  if(request.method!=='POST'||request.headers.get('Content-Type')!=='application/json')return reply({code:'expected-json-post'},405);
  const who=await authority(request);
  if(who?.scope!==mode||who.kind!=='isolated-population-registrar'||!id(who.worldId)||!id(who.epochId)||!int(who.observationWorldMs))
   return reply({code:'registrar-required'},403);
  let body;
  try{const text=await request.text();if(text.length>1000)return reply({code:'malformed'},400);body=JSON.parse(text)}
  catch{return reply({code:'malformed'},400)}
  if(!body||Object.keys(body).length!==3||body.op!=='register-observed-npc-birth'||!id(body.observationId)||!int(body.expectedVersion))
   return reply({code:'invalid-command'},400);
  const {worldId:w,epochId:e,observationWorldMs:now}=who;
  db.exec('BEGIN IMMEDIATE');
  try{
   const row=observed.get(body.observationId,w,e);
   if(!row||row.fact!=='verified-npc-birth'||
      !id(row.family_ref)||!id(row.city)||!id(row.custody)||!int(row.occurred_ms)||row.occurred_ms>now){
    db.exec('ROLLBACK');return reply({code:'observed-birth-unverified'},409);
   }
   const prior=find.get(row.id,w,e);
   if(prior){
    db.exec('ROLLBACK');return reply({status:'already-recorded',receiptId:prior.id,cid:prior.cid,sequence:prior.source_sequence});
   }
   const h=head.get(w,e);
   if(!h||h.version!==body.expectedVersion||h.version>=Number.MAX_SAFE_INTEGER||h.through>=Number.MAX_SAFE_INTEGER){
    db.exec('ROLLBACK');return reply({code:'stale-registrar-version'},409);
   }
   if(row.source_seq!==h.through+1||row.occurred_ms<h.last_ms){
    db.exec('ROLLBACK');return reply({code:'registrar-cursor-gap'},409);
   }
   const cid='synthetic-npc-'+randomUUID(),v=h.version+1;
   if(compare.run(v,row.source_seq,row.occurred_ms,w,e,h.version,h.through).changes!==1){
    db.exec('ROLLBACK');return reply({code:'stale-registrar-version'},409);
   }
   // Preserve supplied verified custody; never infer unassigned from absence.
   issue.run(row.id,w,e,row.source_seq,'npc.birth.occurred','registrar-committed',cid,row.city,row.occurred_ms,row.custody);
   db.exec('COMMIT');
   return reply({status:'registered',receiptId:row.id,cid,sequence:row.source_seq},201);
  }catch(e){db.exec('ROLLBACK');throw e}
 };
}

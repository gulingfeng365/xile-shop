import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from 'node:http';
import {makeIsolatedHumanLifeBoundary} from './world63-human-life-boundary-isolated.mjs';

const scope='isolated-human-life-preview-v1',worldId='synthetic-world',epochId='synthetic-epoch';
test('native HTTP preview requires original terminal, consent and reserved avatar; duplicate reads have one basis',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`
  CREATE TABLE human_world_read(world,epoch,version,PRIMARY KEY(world,epoch));
  CREATE TABLE human_terminal_read(event PRIMARY KEY,world,epoch,owner,cid,generation,world_ms,receipt,type,committed,state);
  CREATE TABLE human_consent_read(intent PRIMARY KEY,event,world,epoch,owner,from_cid,generation,next_cid,method,receipt,confirmed,active,expires);
  CREATE UNIQUE INDEX one_current_consent ON human_consent_read(world,epoch,owner,event) WHERE active=1;
  CREATE TABLE human_avatar_read(cid PRIMARY KEY,world,epoch,kind,owner,controller,custody,state,opt_in,
   reservation_event,reservation_uid,reservation_receipt,revision,until,from_cid,generation);
  INSERT INTO human_world_read VALUES('synthetic-world','synthetic-epoch',19);
  INSERT INTO human_terminal_read VALUES
   ('terminal-a','synthetic-world','synthetic-epoch','synthetic-owner','old-a',3,1000,'terminal-receipt-a','life.ended',1,'confirmed-death'),
   ('terminal-b','synthetic-world','synthetic-epoch','synthetic-owner','old-b',4,1000,'terminal-receipt-b','life.ended',1,'confirmed-death'),
   ('terminal-pending','synthetic-world','synthetic-epoch','synthetic-owner','old-pending',2,1000,'pending-only','life.ended',0,'confirmed-death');
  INSERT INTO human_consent_read VALUES
   ('intent-a','terminal-a','synthetic-world','synthetic-epoch','synthetic-owner','old-a',3,'custom-own','create-own','consent-a',1,1,1600),
   ('intent-b','terminal-b','synthetic-world','synthetic-epoch','synthetic-owner','old-b',4,'unmanaged-npc','select-unmanaged','consent-b',1,1,1650);
  INSERT INTO human_avatar_read VALUES
   ('custom-own','synthetic-world','synthetic-epoch','own','synthetic-owner',NULL,'owned','available',0,'terminal-a','synthetic-owner','reservation-a',4,1700,'old-a',3),
   ('unmanaged-npc','synthetic-world','synthetic-epoch','unattended-npc',NULL,NULL,'unassigned','available',1,'terminal-b','synthetic-owner','reservation-b',5,1550,'old-b',4);
 `);
 const api=makeIsolatedHumanLifeBoundary({db,mode:scope,
  authorize:req=>{const uid=req.headers.get('x-synthetic-owner');return uid?{scope,uid,worldId,epochId}:null},
  clock:()=>({worldId,epochId,running:true,worldMs:1200})});
 const server=createServer(async(req,res)=>{
  try{const out=await api(new Request('http://127.0.0.1'+req.url,{headers:req.headers,method:req.method}));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
  }catch(e){res.writeHead(500);res.end(String(e.message))}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const get=async(terminal,intent,uid='synthetic-owner',method='GET')=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/__lineage_qa/human-preview?'+new URLSearchParams({terminal,intent}),
   {method,headers:{'x-synthetic-owner':uid}});
  return {http:r.status,cache:r.headers.get('Cache-Control'),...(await r.json())};
 };
 const changes=()=>db.prepare('SELECT total_changes() AS n').get().n;
 const initial=changes();
 const [a,replay]=await Promise.all([get('terminal-a','intent-a'),get('terminal-a','intent-a')]);
 assert.deepEqual(a,replay);assert.equal(a.status,'preview-only');assert.equal(a.method,'create-own');assert.equal(a.nextCid,'custom-own');
 assert.equal(a.basis.terminalReceipt,'terminal-receipt-a');assert.equal(a.basis.consentReceipt,'consent-a');
 assert.equal(a.basis.reservationReceipt,'reservation-a');assert.equal(a.basis.worldVersion,19);
 assert.equal(a.cache,'private, no-store');
 const b=await get('terminal-b','intent-b');assert.equal(b.method,'select-unmanaged');assert.equal(b.basis.validUntil,1550);
 for(const bad of [await get('terminal-a','intent-a','other-account'),await get('terminal-pending','intent-a')])
  assert.equal(bad.code,'unconfirmed-life');
 assert.equal((await get('terminal-a','intent-b')).code,'awaiting-owner-choice');
 assert.equal((await get('terminal-a','intent-a','synthetic-owner','POST')).http,405);
 for(const r of [a,b])for(const key of ['fee','price','balance','asset','claim','order','ticket','ledger'])assert.equal(r[key],undefined);
 assert.equal(changes(),initial);
 db.exec("UPDATE human_avatar_read SET controller='different-npc-controller' WHERE cid='unmanaged-npc'");
 const after=changes();
 assert.equal((await get('terminal-b','intent-b')).code,'avatar-unavailable');assert.equal(changes(),after);
});

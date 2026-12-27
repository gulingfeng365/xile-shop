import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';

const mode='isolated-nonplayer-v1',epoch='synthetic.pop.city2.v1',pilotId='trial-city2',uid='fixture-only';
const wrap=db=>({prepare:q=>({bind:(...a)=>({first:()=>db.prepare(q).get(...a)})})});
function setup(t,{samePhysical=true,formalTable='SOCIETY_WORLD'}={}){
 const pilot=new DatabaseSync(':memory:'),formal=samePhysical?pilot:new DatabaseSync(':memory:');
 t.after(()=>{if(!samePhysical)formal.close();pilot.close()});
 // The marker alone is not enough: two binding objects can wrap the same
 // database. SQLite table names are case-insensitive and tests must be too.
 pilot.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
 pilot.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pilotId,epoch,mode);
 if(formalTable)pilot.exec('CREATE TABLE '+formalTable+'(v INTEGER)');
 if(!samePhysical)formal.exec('CREATE TABLE society_world(v INTEGER)');
 const bindings={XILE_DB:wrap(formal),POP_PILOT_DB:wrap(pilot),WORLD63_POP_PILOT_UID:uid,
  WORLD63_POP_PILOT_ACTIVE:mode,WORLD63_POP_PILOT_ID:pilotId,WORLD63_POP_PILOT_EPOCH:epoch};
 let calls=0;
 assert.notEqual(bindings.XILE_DB,bindings.POP_PILOT_DB);
 const handler=occupationPilotGateway({authorize:async()=>uid,readView:async()=>{calls++;return {ok:true,formal:false}},
  actions:{'seek-work':async()=>{calls++;return {ok:true,formal:false}}}});
 const fetch=(method='GET')=>handler(new Request('https://fixture.invalid'+occupationPilotPath,{method,
  headers:{'X-Xile-Map-Mode':'national-63',origin:'https://fixture.invalid','content-type':'application/json'},
  ...(method==='POST'?{body:JSON.stringify({action:'seek-work',requestId:'isolated-check-0001',selection:'fixture'})}:{})}),bindings);
 return {pilot,fetch,calls:()=>calls};
}

test('two distinct wrappers pointing to one formally shaped DB with correct pilot marker cannot reach any handler',async t=>{
 const f=setup(t);
 const before=f.pilot.prepare('SELECT total_changes() n').get().n;
 for(const method of ['GET','POST'])assert.equal((await f.fetch(method)).status,404);
 assert.equal(f.calls(),0);
 assert.equal(f.pilot.prepare('SELECT total_changes() n').get().n,before);
});

test('uppercase or mixed-case real schema table names deny independently even with separate DB objects',async t=>{
 for(const name of ['USERS','Society_Entities','Society_Receipts','BANK_ACCOUNTS','Sessions']){
  const f=setup(t,{samePhysical:false,formalTable:name});
  assert.equal((await f.fetch()).status,404,name);
  assert.equal(f.calls(),0,name);
 }
});

test('a clean separately bound pilot can read, but a second marker row must fail closed',async t=>{
 const f=setup(t,{samePhysical:false,formalTable:null});
 assert.equal((await f.fetch()).status,200);
 assert.equal(f.calls(),1);
 f.pilot.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run('other-pilot','synthetic.other','isolated-nonplayer-v1');
 assert.equal((await f.fetch()).status,404);
 assert.equal(f.calls(),1);
});

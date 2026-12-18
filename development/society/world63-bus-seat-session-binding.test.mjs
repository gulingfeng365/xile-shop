import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readBusSeatSessionBinding} from './world63-bus-seat-session-binding.mjs';

const origin='https://test.invalid',nowIso='2026-12-19T01:00:00.000Z';
const scope={uid:'u',cid:'c',generation:1,worldEpoch:'national-initial-world.formal.v2:500'};
const req=(t,o=origin,method='GET',cookies)=>new Request(o+'/verified-seat',{
 method,headers:{cookie:cookies??'__Host-xile_session='+t,origin:o},});
function setup(){
 const s=new DatabaseSync(':memory:');
 s.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('u'); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id,expires_at); CREATE TABLE society_world(singleton,version,body); INSERT INTO society_world VALUES(1,3,'{\"format\":2}'); CREATE TABLE society_entities(kind,entity_id,revision,body); INSERT INTO society_entities VALUES('people','u',3,'{\"cid\":\"c\",\"generation\":1}'); CREATE TABLE society_receipts(actor,delta,request_id,command,version,world_ms); INSERT INTO society_receipts VALUES('',0,'national-initial-world.formal.v2','initial-national-world',2,500);");
 for(const [a,b] of [['synthetic-a','2027-01-01'],['synthetic-b','2027-01-01'],['expired','2020-01-01']]){
  s.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(createHash('sha256').update(a).digest('hex'),'u',b);
 }
 const db={prepare(sql){return {bind(...v){return {async first(){return s.prepare(sql).get(...v)}}}}}};
 return {s,db};
}
test('same session role returns stable opaque digest and distinct valid login returns different binding',async()=>{
 const {db}=setup();
 const a=await readBusSeatSessionBinding(req('synthetic-a'),db,scope,{nowIso});
 assert.match(a,/^[a-f0-9]{64}$/);
 assert.notEqual(a,createHash('sha256').update('synthetic-a').digest('hex'));
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a'),db,scope,{nowIso}),a);
 assert.notEqual(await readBusSeatSessionBinding(req('synthetic-b'),db,scope,{nowIso}),a);
});
test('logout, expiry, role swap, mixed origins and invalid forms fail closed',async()=>{
 const {s,db}=setup();
 assert.equal(await readBusSeatSessionBinding(req('expired'),db,scope,{nowIso}),null);
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a',origin,'POST'),db,scope,{nowIso}),null);
 const cross=new Request(origin+'/verified-seat',{headers:{cookie:'__Host-xile_session=synthetic-a',origin:'https://other.invalid'}});
 assert.equal(await readBusSeatSessionBinding(cross,db,scope,{nowIso}),null);
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a',origin,'GET','__Host-xile_session=synthetic-a; __Host-xile_session=synthetic-b'),db,scope,{nowIso}),null);
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a'),db,{...scope,worldEpoch:'old'}, {nowIso}),null);
 s.exec("UPDATE society_entities SET body='{\"cid\":\"new-c\",\"generation\":2}' WHERE entity_id='u'");
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a'),db,scope,{nowIso}),null);
 s.exec("DELETE FROM sessions");
 assert.equal(await readBusSeatSessionBinding(req('synthetic-a'),db,{...scope,cid:'new-c',generation:2},{nowIso}),null);
});

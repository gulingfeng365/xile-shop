import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {qa6DriveWriteAllowed,qa6DriveMapAuthorize,QA6_DRIVE_ORIGIN as origin} from './world63-qa6-native-egress.mjs';
const uid='qa6-role-fixture',cid='original-cid',title={plate:'喜A-01',purchased:10,model:1,condition:90,vehicleInstanceId:'fixture-car',city:0,rentedUntil:90},scope='a'.repeat(64);
function rig(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("CREATE TABLE users(id TEXT,username TEXT);CREATE TABLE shop_admins(uid TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER);CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);INSERT INTO society_world VALUES(1,4,'{\"format\":2}');");
 const original={cid,generation:1,health:100,caravan:title},g={v:1,uid,cid,generation:1,expiresAt:500000};
 db.prepare('INSERT INTO users VALUES(?,?)').run(uid,'xile_qa_06');
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,JSON.stringify(original),1);
 let mark,reads=0,auths=0,wall=490000,session=uid;
 const checked=new Promise(r=>mark=r),env={XILE_OWNER_UID:'not-test-owner',WORLD63_QA6_EGRESS_ACTIVE:'qa6-native-egress-v1',WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:JSON.stringify(g),XILE_DB:{prepare(sql){return {bind(...args){return {first:async()=>{const row=db.prepare(sql).get(...args);reads++;mark();return row}}}}}}};
 const now=()=>wall,auth=async()=>{auths++;return session};
 let c;const request=path=>new Request(origin+path,{method:'POST',duplex:'half',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:new ReadableStream({start(r){c=r}})});
 const release=body=>{c.enqueue(new TextEncoder().encode(JSON.stringify(body)));c.close()};
 const change=patch=>db.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify({...original,...patch}),uid);
 return {db,env,auth,now,request,release,checked,change,g,clock:value=>wall=value,session:value=>session=value,calls:()=>({reads,auths})}
}
const walk={room:'street',x:123,y:456,vehicle:false,driving:false,parkingDriving:true,directing:false},
 park={type:'vehicleParking',op:'park',scope,plate:title.plate,purchased:10,request:crypto.randomUUID()},
 move={action:'move',points:[[123,456]]};
const bp='/api/world/world63/society',pp=bp+'/presence',mp='/world63-map/test/scene/pose';
for(const [name,path,body,mutate,want] of [
 ['late replaced character foot presence',pp,walk,f=>f.change({cid:'replacement-cid',generation:2}),false],
 ['late replaced car plate',bp,park,f=>f.change({caravan:{...title,plate:'another-title'}}),false],
 ['late replaced car instance but retained same plate',bp,park,f=>f.change({caravan:{...title,vehicleInstanceId:'different-car'}}),false],
 ['late changed title during signed map move',mp,move,f=>f.change({caravan:{...title,vehicleInstanceId:'different-car'}}),null],
 ['late replaced character map movement',mp,move,f=>f.change({cid:'replacement-cid',generation:2}),null],
 ['late revoked original session',pp,walk,f=>f.session(null),false],
 ['late actual admin appointment',mp,move,f=>f.db.prepare('INSERT INTO shop_admins VALUES(?)').run(uid),null],
 ['late health becomes explicitly zero',bp,park,f=>f.change({health:0}),false],
 ['late grant expires',mp,move,f=>f.clock(500000),null],
 ['late grant is replaced by renewal of same tuple',bp,park,f=>f.env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE=JSON.stringify({...f.g,expiresAt:600000}),false],
 ['late QA flag revoked',pp,walk,f=>delete f.env.WORLD63_QA6_EGRESS_ACTIVE,false],
 ['same original title; only parking state changes',bp,park,f=>f.change({caravan:{...title,vehicleParking:{revision:8,status:'driving',pose:[17,23]}}}),true],
 ['same original identity after slow valid walking request',pp,walk,()=>{},true],
 ['same original identity after slow valid signed move',mp,move,()=>{},uid],
])test(name+' after genuine streamed request delay with SQLite',async t=>{
 const f=rig(t),req=f.request(path),ongoing=path===mp?qa6DriveMapAuthorize(f.auth,{now:f.now})(req,f.env):qa6DriveWriteAllowed(req,f.env,f.auth,{now:f.now});
 await f.checked;mutate(f);f.release(body);
 const observed=await ongoing;assert.equal(observed,want);
 if(want===true||want===uid)assert.deepEqual(f.calls(),{reads:2,auths:2});
});

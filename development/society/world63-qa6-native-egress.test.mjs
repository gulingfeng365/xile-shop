import {test} from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';
import {QA6_DRIVE_ORIGIN as origin,qa6DriveMapAuthorize,qa6DriveWriteAllowed} from './world63-qa6-native-egress.mjs';
const uid='isolated-qa6',cid='cid6',owner='admin',now=10000000,plate='喜A201',scope='d'.repeat(64),body='/api/world/world63/society',presence=body+'/presence',rid=crypto.randomUUID(),title={plate,purchased:10,model:1,condition:100,vehicleInstanceId:'car-original'};
function setup(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT);CREATE TABLE shop_admins(uid TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER);CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT);');
 sqlite.prepare("INSERT INTO society_world VALUES(1,10,'{\"format\":2}')").run();
 const p={cid,generation:1,health:100,deceased:0,lifeStatus:'alive',suspended:0,incident:null,caravan:title};
 for(const [u,name] of [[uid,'xile_qa_06'],['other','ordinary'],[owner,'admin']]){
 sqlite.prepare('INSERT INTO users VALUES(?,?)').run(u,name);sqlite.prepare("INSERT INTO society_entities VALUES('people',?,?,1)").run(u,JSON.stringify(p))}
 sqlite.prepare('INSERT INTO shop_admins VALUES(?)').run(owner);
 const env={XILE_DB:{prepare(q){return {bind(...a){return {first:async()=>sqlite.prepare(q).get(...a)}}}}},XILE_OWNER_UID:owner,WORLD63_QA6_EGRESS_ACTIVE:'qa6-native-egress-v1',WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:JSON.stringify({v:1,uid,cid,generation:1,expiresAt:now+30000})};
 const auth=async r=>r.headers.get('X-Local-Session'),request=(path,payload,{host=origin,user=uid,headerOrigin=host,method=payload?'POST':'GET',mode='national-63'}={})=>new Request(host+path,{method,headers:{Origin:headerOrigin,'Content-Type':'application/json','X-Local-Session':user,'X-Xile-Map-Mode':mode},...payload?{body:JSON.stringify(payload)}:{}});
 const check=(r,e=env)=>qa6DriveWriteAllowed(r,e,auth,{now:()=>now}),map=qa6DriveMapAuthorize(auth,{now:()=>now});
 return {sqlite,env,p,check,map,request,close:()=>sqlite.close()}
}
const park=(op,extra={})=>({type:'vehicleParking',op,scope,plate,purchased:10,request:rid,...extra});
const walk={room:'street',x:100,y:-800,vehicle:false,driving:false,directing:false,parkingDriving:true,item:'',playing:false,emote:null};
const car={room:'street',x:101,y:-800,vehicle:true,driving:true,directing:false,parkingDriving:true,angle:0,paint:0,livery:0,style:'compact',color:'#112233',working:false,brake:false,emote:null};
test('real SQLite exact QA6: original parking three operations and current car/foot presence only',async t=>{const f=setup();t.after(f.close);
 for(const payload of [park('preparePickup'),park('preparePickup',{resumeSeated:true}),park('depart',{pickupId:rid}),park('park')])assert.equal(await f.check(f.request(body,payload)),true);
 for(const sample of [walk,car,{leave:true}])assert.equal(await f.check(f.request(presence,sample)),true);
 for(const payload of [park('park',{plate:'peer'}),park('park',{purchased:9}),park('park',{uid:'other'}),park('returnCar'),park('depart'),park('preparePickup',{resumeSeated:false}),{type:'rentCar',request:rid},{type:'pulse',request:rid},{type:'pay',request:rid}])assert.equal(await f.check(f.request(body,payload)),false);
 for(const sample of [{...car,style:'tram'},{...car,parkingDriving:false},{...car,working:true},{...car,item:'rod'},{...car,room:'other:1'},{...walk,uid:'other'}])assert.equal(await f.check(f.request(presence,sample)),false);
 for(const opt of [{host:'https://xn--fjqs1p.shop'},{host:'https://qa5.xn--fjqs1p.shop'},{user:'other'},{user:owner},{mode:'wrong'},{headerOrigin:'https://foreign.invalid'}])assert.equal(await f.check(f.request(body,park('park'),opt)),false);
 assert.equal(await f.check(f.request(body+'?crew=0,1',park('park'))),false);assert.equal(await f.check(f.request(body+'/formal-encounter',park('park'))),false)
});
test('same existing identity, default off, exact expiry, no public wildcard, and private map original paths',async t=>{const f=setup();t.after(f.close);
 const page=f.request('/open-world',null),point=f.request('/world63-map/test/scene/pose',{action:'move',points:Array.from({length:100},()=>[12,34])});assert.equal(await f.map(page,f.env),uid);assert.equal(await f.map(point,f.env),uid);
 for(const [path,a] of [['/world63-map/test/scene/pose',{action:'teleport'}],['/world63-map/test/scene/metro',{action:'board'}],['/world63-map/test/scene/air',{action:'depart'}],['/world63-map/test/scene/link',{action:'begin'}]])assert.equal(await f.map(f.request(path,a),f.env),null);
 for(const a of ['guide','search','crowd'])assert.equal(await f.map(f.request('/world63-map/test/scene/'+a,{scope}),f.env),uid);
 for(const key of [undefined,'off']){const e={...f.env,WORLD63_QA6_EGRESS_ACTIVE:key};assert.equal(await f.map(page,e),null);assert.equal(await f.check(f.request(body,park('park')),e),false)}
 for(const g of [{v:2,mode:'native-licensed-driver-v1'},{v:1,uid,cid,generation:1,expiresAt:now},{v:1,uid,cid,generation:1,expiresAt:now+7200001},{v:1,uid,cid,generation:1,expiresAt:now+1,wildcard:true}]){const e={...f.env,WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:JSON.stringify(g)};assert.equal(await f.map(page,e),null);assert.equal(await f.check(f.request(body,park('park')),e),false)}
 // As in the original lifecycle, absent health is the initial healthy value; explicit bad/dead/zero values are still denied.
 f.sqlite.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify({...f.p,health:undefined}),uid);assert.equal(await f.map(page,f.env),uid);
 for(const diff of [{health:'100'},{generation:2},{cid:'old'},{health:0},{suspended:1},{incident:{stage:'care'}},{metro2Journey:{v:1}}]){
 f.sqlite.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify({...f.p,...diff}),uid);assert.equal(await f.map(page,f.env),null);assert.equal(await f.check(f.request(body,park('park'))),false)}
 f.sqlite.prepare("UPDATE society_entities SET body=? WHERE entity_id=?").run(JSON.stringify(f.p),uid);
 f.sqlite.prepare("INSERT INTO shop_admins VALUES(?)").run(uid);assert.equal(await f.map(page,f.env),null);assert.equal(await f.check(f.request(body,park('park'))),false)
});

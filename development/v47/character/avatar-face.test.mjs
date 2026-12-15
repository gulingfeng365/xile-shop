import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../../../site/_worker.js';
import {defaultFace,faceGeometry,validateFace} from '../../../site/avatar-face-core.mjs';
const origin='https://test.xile.invalid';
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER);
CREATE TABLE sessions(token_hash TEXT,user_id TEXT,expires_at TEXT);
CREATE TABLE player_uids(user_id TEXT);
INSERT INTO player_uids VALUES('first'),('second');
INSERT INTO users VALUES('first','test-a',0),('second','test-b',0);`);
sql.exec(readFileSync(new URL('../../../database/migrations/avatar-face-v1.sql',import.meta.url),'utf8'));
const db={prepare(query){const s=sql.prepare(query);return {bind(...p){return {first:async()=>s.get(...p)??null,run:async()=>({meta:s.run(...p)})};}}}};
for(const name of ['first','second']){
 const hashed=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(name))).toString('hex');
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hashed,name,'2099-01-01');
}
const send=(method='GET',token='first',body,override=origin)=>worker.fetch(
 new Request(origin+'/api/avatar-face',{method,headers:{...(token?{cookie:'__Host-xile_session='+token}:{}),origin:override,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),
 {XILE_DB:db,ASSETS:{fetch:async()=>new Response('static',{status:404})}},{waitUntil(){}});
test('face geometry reacts independently and values stay bounded',()=>{
 for(const k of Object.keys(defaultFace))assert.notDeepEqual(faceGeometry({...defaultFace,[k]:4}),faceGeometry(defaultFace));
 for(const value of [-5,5,1.4,'2'])assert.equal(validateFace({...defaultFace,jaw:value}),null);
});
test('anonymous, foreign-origin writes, invalid payloads and unsupported methods fail',async()=>{
 assert.equal((await send('GET',null)).status,401);
 assert.equal((await send('PUT','first',{face:defaultFace,revision:0},'https://other.invalid')).status,403);
 assert.equal((await send('PUT','first',{face:{...defaultFace,jaw:5},revision:0})).status,400);
 assert.equal((await send('PUT','first',{face:defaultFace,revision:0,pad:'a'.repeat(3000)})).status,413);
 assert.equal((await send('POST')).status,405);
});
test('isolates accounts and refuses obsolete revision',async()=>{
 const face={...defaultFace,jaw:3,nose:-2};
 assert.deepEqual(await (await send()).json(),{face:defaultFace,revision:0});
 const write=await send('PUT','first',{face,revision:0});assert.equal(write.status,200);
 assert.deepEqual(await write.json(),{face,revision:1});
 assert.equal((await send('PUT','first',{face:defaultFace,revision:0})).status,409);
 assert.deepEqual(await (await send('GET','second')).json(),{face:defaultFace,revision:0});
 assert.deepEqual(await (await send()).json(),{face,revision:1});
 const a=await send('PUT','first',{face:defaultFace,revision:1});assert.equal(a.status,200);
 assert.equal((await a.json()).revision,2);
});

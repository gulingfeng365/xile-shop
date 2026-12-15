import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {appearance} from './api.mjs';
import {preset,proportions,morphKeys,defaultLook,validateLook} from './model.mjs';
const url='https://test.example/api/avatar-appearance',origin=new URL(url).origin;
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE player_uids(user_id TEXT);
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);
 CREATE TABLE player_avatar_faces(user_id TEXT,face_json TEXT);
 INSERT INTO users VALUES('u'),('other');INSERT INTO player_uids VALUES('u'),('other');
 INSERT INTO player_avatar_faces VALUES('u','{"jaw":2,"brows":-4}');`);
sql.exec(readFileSync(new URL('migration.sql',import.meta.url),'utf8'));
for(const id of ['u','other']){
 const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))).toString('hex');
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(id,digest,'2099-01-01');
}
const DB={prepare(s){const st=sql.prepare(s);return {bind(...a){return {first:async()=>st.get(...a)??null,run:async()=>({meta:st.run(...a)})};}};}};
const call=(method='GET',id='u',body,from=origin)=>appearance(new Request(url,{method,headers:{origin:from,...(id?{cookie:'__Host-xile_session='+id}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
test('25 morphs alter a geometry input, and female/male/neutral presets are distinct',()=>{
 assert.equal(morphKeys.length,25);
 for(const key of morphKeys){const l=defaultLook();l.morph[key]=19;assert.notDeepEqual(proportions(l),proportions(defaultLook()),key);}
 assert.notDeepEqual(proportions(preset('woman')),proportions(preset('man')));assert.notDeepEqual(proportions(preset('woman')),proportions(preset('balanced')));
});
test('legacy ports to a draft; female look saves and reloads, old record and other user remain intact',async()=>{
 const old=await(await call()).json();assert.equal(old.fromLegacy,true);assert.equal(old.look.morph.jaw,10);assert.equal(old.look.morph.brows,-20);
 const l=preset('woman');l.morph.ears=17;l.style.hair='tail';
 const w=await call('PUT','u',{look:l,revision:0});assert.equal(w.status,200);
 assert.deepEqual(await(await call()).json(),{look:l,revision:1});
 assert.equal((await(await call('GET','other')).json()).revision,0);
 assert.equal(sql.prepare('SELECT face_json FROM player_avatar_faces').get().face_json,'{"jaw":2,"brows":-4}');
 assert.equal((await call('PUT','u',{look:l,revision:0})).status,409);
});
test('guest, foreign origin, invalid morph, excessive body leave saved state untouched',async()=>{
 assert.equal((await call('GET',null)).status,401);
 assert.equal((await call('PUT','u',{look:preset('woman'),revision:1},'https://off.invalid')).status,403);
 const l=preset('woman');l.morph.jaw=21;assert.equal(validateLook(l),null);
 assert.equal((await call('PUT','u',{look:l,revision:1})).status,400);
 assert.equal((await call('PUT','u',{look:l,revision:1,extra:'x'.repeat(5000)})).status,413);
 assert.equal((await(await call()).json()).revision,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {newC38WorldEventPublisher,npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
const day=(y,m,d)=>Date.UTC(y,m-1,d)-28_800_000;
const source=await loadPinnedC38PrivateSource(process.env.C38_WORKER_SOURCE_PATH??new URL('../../../site/_worker.js',import.meta.url));
const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const rogue=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
const hex=b=>Buffer.from(b).toString('hex');
const keyId='qa-world-simulator',root='a'.repeat(64),publicKey=hex(await crypto.subtle.exportKey('raw',key.publicKey));
async function signed(body={},privateKey=key.privateKey){
 const v={format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',
  eventId:'birth-a',kind:'birth',worldMs:day(2028,4,1),clockRevision:3,ordinal:null,cid:null,district:1,station:17,sourceRoot:root,...body};
 return {keyId,signature:hex(await crypto.subtle.sign('Ed25519',privateKey,npcC38WorldEventBytes(v,keyId))),body:v};
}
const create=()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('./c38-eligibility-freeze.sql',import.meta.url),'utf8'));
 sql.exec('CREATE TABLE xile_world_segments(revision INTEGER PRIMARY KEY,rate INTEGER); INSERT INTO xile_world_segments VALUES(3,50)');
 let world=day(2028,4,5), revision=3, dropped=false;
 const db={prepare(query){return {bind(...params){return {
  first:async()=>sql.prepare(query).get(...params),
  run:async()=>{const changes=sql.prepare(query).run(...params).changes;if(dropped){dropped=false;throw Error('synthetic transport loss');}return {success:true,meta:{changes}};},
  all:async()=>({success:true,results:sql.prepare(query).all(...params)})};}};},withSession(){return this;}};
 const readClock=async()=>({source:'xile_world_now',worldMs:world,revision,rate:50});
 const publish=newC38WorldEventPublisher({db,source,readClock,publishers:[{keyId,publicKey}]});
 const eligibility=newC38EligibilityFreezeReader({db,source,readClock});
 const read=async id=>{const f=await eligibility.freeze({contestId:id,districts:[1]});return eligibility.readPart({fence:f,expectedBasis:f.basisDigest,part:500,commitment:root});};
 return {sql,publish,read,move(t){world=t;},rev(r){revision=r;},drop(){dropped=true;}};
};
test('trusted birth publishes once, ages into the frozen roll, and trusted death excludes later polls',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const event=await signed();const result=await f.publish(event);
 assert.deepEqual(result,{committed:true,replayed:false,sequence:1,ordinal:25000001,cid:'PN040000001'});
 assert.deepEqual(await f.publish(event),{...result,replayed:true});
 assert.equal((await f.read('qa-infant')).registered,0);
 f.move(day(2046,4,1));assert.equal((await f.read('qa-adult')).registered,1);
 const death=await signed({eventId:'death-a',kind:'deceased',worldMs:day(2046,4,1),ordinal:result.ordinal,cid:result.cid,district:null,station:null});
 await f.publish(death);
 assert.equal((await f.read('qa-later')).registered,0);
});
test('bad signatures, conflicting event ids, wrong CID and stale atomic clock do not commit',async t=>{
 const f=create();t.after(()=>f.sql.close());
 await assert.rejects(()=>signed({},rogue.privateKey).then(f.publish),/signature-mismatch/);
 await f.publish(await signed());
 await assert.rejects(()=>signed({district:2,station:33}).then(f.publish),/conflicting/);
 await assert.rejects(()=>signed({eventId:'wrong-id',kind:'outside',ordinal:1,cid:'PN000000001',district:null,station:null}).then(f.publish),/misbound/);
 f.sql.exec('INSERT INTO xile_world_segments VALUES(4,50)');
 await assert.rejects(()=>signed({eventId:'late'}).then(f.publish),/write-fence-not-held/);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM xile_c38_civic_births').get().n,1);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM xile_c38_civic_events').get().n,0);
});
test('retry after lost acknowledgement reads the durable birth without minting a second CID',async t=>{
 const f=create();t.after(()=>f.sql.close());
 const b=await signed();f.drop();
 const first=await f.publish(b),second=await f.publish(b);
 assert.equal(first.replayed,true);assert.deepEqual(first,second);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM xile_c38_civic_births').get().n,1);
});

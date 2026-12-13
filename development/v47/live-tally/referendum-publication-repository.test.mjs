import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createReferendumPublicationRepository} from './referendum-publication-repository.mjs';
const utc=1797202250000, w=1798103600000;
const id='test-approved-next',digest='a'.repeat(64),digestB='b'.repeat(64),clockRev='revision-8';
const plan=Array.from({length:500},(_,i)=>({first:i*50000+1,count:50000,registered:39000}));
const checked={ready:true,kind:'referendum',contestId:id,planDigest:digest,clockRevision:clockRev};
const session=Symbol('trusted');
function fixture(){
 const sq=new DatabaseSync(':memory:');
 let now=utc;
 sq.function('unixepoch',(_mode)=>now/1000);
 sq.exec('PRAGMA foreign_keys=ON');
 for(const f of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql'])sq.exec(readFileSync(new URL(f,import.meta.url),'utf8'));
 sq.prepare('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
  id,digest,clockRev,w,utc,w+50000,w+100000,'1'.repeat(64),'2'.repeat(64),'3'.repeat(64),'4'.repeat(64),10,19_500_000,25_000_000,JSON.stringify(plan),'vault-not-secret-ref');
 const db={prepare(sql){return {bind(...a){return {
  run:async()=>({success:true,meta:sq.prepare(sql).run(...a)}),
  first:async()=>sq.prepare(sql).get(...a)??null,
 };}};},withSession(){return this;}};
 const clock=()=>({worldMs:w+(now-utc)*50,rate:50,revision:clockRev});
 const guard={check:async(i,s)=>i===id&&s===session?checked:{ready:false,blockers:['permission-denied']},recheck:async()=>checked};
 const repo=(opts={})=>createReferendumPublicationRepository({db,gate:guard,readClock:clock,...opts});
 const counts=()=>['xile_ref_publication_seal','xile_new_referendum','xile_ref_basis'].map(t=>sq.prepare('SELECT count(*) n FROM '+t).get().n);
 return {sq,repo,counts,setNow:t=>{now=t;},guard,clock};
}
test('one authorized, approved plan creates the prospectively frozen event and basis under a single seal',async()=>{
 const {repo,counts,sq}=fixture();const f=repo();
 const a=await f.publish(session,id);
 assert.equal(a.published,true);assert.equal(a.replayed,false);assert.equal(a.opensAt,w+50000);
 assert.deepEqual(counts(),[1,1,1]);assert.equal(sq.prepare('SELECT political_population p FROM xile_ref_basis').get().p,25000000);
 const b=await f.publish(session,id);assert.equal(b.published,true);assert.equal(b.replayed,true);assert.deepEqual(counts(),[1,1,1]);
 assert.match(JSON.stringify(b),/published/);assert.doesNotMatch(JSON.stringify(b),/vault|commitment|private|seed/);
});
test('guest, wrong race kind, changed approval and changed world clock do not create anything',async()=>{
 const {repo,counts,guard,clock}=fixture();
 assert.equal((await repo().publish(Symbol(),id)).published,false);
 assert.equal((await repo({gate:{...guard,check:async()=>({...checked,kind:'assembly'})}}).publish(session,id)).published,false);
 assert.equal((await repo({gate:{...guard,recheck:async()=>({...checked,planDigest:digestB})}}).publish(session,id)).published,false);
 assert.equal((await repo({readClock:()=>({...clock(),revision:'wrong'})}).publish(session,id)).published,false);
 assert.deepEqual(counts(),[0,0,0]);
});
test('the storage engine blocks an approval revoked between readiness and the authoritative write',async()=>{
 const {repo,counts,sq}=fixture();
 sq.prepare('INSERT INTO xile_ref_publication_revoked VALUES (?,?)').run(id,utc);
 assert.equal((await repo().publish(session,id)).published,false);assert.deepEqual(counts(),[0,0,0]);
});
test('storage-side clock guard rejects a stale app clock after voting would be open',async()=>{
 const {repo,counts,setNow}=fixture();
 setNow(utc+2000);
 const readClock=()=>({rate:50,revision:clockRev,worldMs:w+1});
 assert.equal((await repo({readClock}).publish(session,id)).published,false);
 assert.deepEqual(counts(),[0,0,0]);
});
test('pinned apportionment mismatch rolls back event, seal, and basis together',async()=>{
 const {repo,counts,sq}=fixture();
 // Approved authority records are immutable; make the basis write fail in the fixture.
 sq.exec("CREATE TRIGGER fixture_reject BEFORE INSERT ON xile_ref_basis BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
 assert.equal((await repo().publish(session,id)).published,false);
 assert.deepEqual(counts(),[0,0,0]);
});

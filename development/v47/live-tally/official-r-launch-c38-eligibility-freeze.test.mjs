import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {newC38EligibilityFreezeReader,bornC38Cid} from './c38-eligibility-freeze.mjs';
const manifestDigest='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const adapterSha256='91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e';
const now=Date.UTC(2050,8,3),M='1'.repeat(64),B='2'.repeat(64);
function fixture(t,bad=false){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(readFileSync(new URL('./c38-eligibility-freeze.sql',import.meta.url),'utf8'));
 const db={prepare:s=>({bind:(...params)=>({first:()=>sql.prepare(s).get(...params),all:()=>({success:true,results:sql.prepare(s).all(...params)})})})};
 const source={pins:{manifestDigest,adapterSha256,total:25000000,purpose:'signed-fictional-census-baseline-only',liveState:false,officialVoting:false},
  *range(first,count,worldMs){
   for(let i=first;i<first+count;i++){
    const cid='PN'+String(i+2).padStart(9,'0');
    yield {ordinal:i,worldMs,uid:cid,profile:{cid,sourceIndex:bad?i:i+1,adult:true,aliveInBaseline:true,district:2,station:36,censusTier:'political',age:35,birthMs:Date.UTC(2015,1,1)}};
   }
  }
 };
 const service=newC38EligibilityFreezeReader({db,source,readClock:async()=>({source:'xile_world_now',worldMs:now,revision:1,rate:50})});
 const freeze=()=>service.freeze({contestId:'c38-ref-local-only',districts:[0,1,2,3,4,5,6,7]});
 const rows=async(fence,part=0)=>{
   const out=[];await service.readPage({fence,expectedBasis:fence.basisDigest,part,page:0,visit:r=>{out.push(r)}});return out;
 };
 const move=(id,ordinal,cid,kind,district,station,at)=>sql.prepare('INSERT INTO xile_c38_civic_events(event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root) VALUES(?,?,?,?,1,?,?,?,?)')
   .run(id,ordinal,cid,at,kind,district,station,M);
 const birth=()=>sql.prepare('INSERT INTO xile_c38_civic_births(birth_event_id,birth_world_ms,clock_revision,district,station,source_root) VALUES(?,?,1,7,127,?)').run('b',Date.UTC(2029,2),B);
 return {freeze,rows,move,birth};
}
test('station follows frozen residence, not subsequent moves or current baseline',async t=>{
 const f=fixture(t),before=await f.freeze();
 f.move('m',1,'PN000000003','residence',0,0,now-2);
 const moved=await f.freeze();
 f.move('n',1,'PN000000003','outside',null,null,now-1);
 const left=await f.freeze();
 const loc=async x=>{const [r]=await f.rows(x);assert(Object.isFrozen(r));return [r.eligible,r.district,r.station,r.stationOrigin,r.stationSourceRoot]};
 assert.deepEqual(await loc(before),[true,2,36,'census',manifestDigest]);
 assert.deepEqual(await loc(moved),[true,0,0,'residence',M]);
 assert.deepEqual(await loc(left),[false,null,null,'outside',M]);
});
test('new adult station 127 and origin survive death, deceased in a future freeze has no station',async t=>{
 const f=fixture(t);f.birth();
 const before=await f.freeze();
 f.move('d',25000001,bornC38Cid(1),'deceased',null,null,now-1);
 const [a]=await f.rows(before,500),[b]=await f.rows(await f.freeze(),500);
 assert.deepEqual([a.eligible,a.station,a.stationOrigin,a.stationSourceRoot],[true,127,'birth',B]);
 assert.deepEqual([b.eligible,b.station,b.stationOrigin,b.stationSourceRoot],[false,null,'deceased',M]);
});
test('wrong source index cannot borrow an unrelated station',async t=>{
 const f=fixture(t,true);await assert.rejects(f.rows(await f.freeze()),/unverified-station-subject/);
});


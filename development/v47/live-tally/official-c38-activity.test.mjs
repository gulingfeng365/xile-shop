import test from 'node:test';
import assert from 'node:assert/strict';
import {readC38AccountActivity} from './official-c38-activity.mjs';
test('aggregate monitor: inclusive start, exclusive end, no double-count or missing CPU substitution',async()=>{
 const opts={from:1700000000000,to:1700003600000,accountTag:'a'.repeat(32)};
 const a=await readC38AccountActivity({...opts,request:async ({path,method,body})=>{
  assert.equal(path,'/graphql');assert.equal(method,'POST');
  assert.match(body.query,/datetime_lt:/);assert.doesNotMatch(body.query,/datetime_leq:|ballot|voter|userId/);
  return {data:{viewer:{accounts:[{workers:[],d1:[{sum:{rowsRead:11,rowsWritten:1}}],pages:[{sum:{requests:3}}]}]}}};
 }});
 assert.equal(a.workers.cpuTimeUs,null);assert.equal(a.workers.requests,null);
 assert.equal(a.d1.rowsRead,11);assert.equal(a.pages.requests,3);assert.equal(a.authorizes,false);
 assert.equal(a.usage,undefined);
 await assert.rejects(readC38AccountActivity({...opts,request:async()=>({errors:[{}]})}),/partial/);
 await assert.rejects(readC38AccountActivity({...opts,to:opts.from,request:()=>assert.fail()}),/window/);
});

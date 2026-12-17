import assert from 'node:assert/strict';
import {test} from 'node:test';
import {world63CutoverRouter} from './world63-cutover-router.mjs';
const base='https://xn--fjqs1p.shop';
test('landing uses the shared account, includes preserved service entrances and drops four stops',async()=>{
 const edge=world63CutoverRouter({fetch:()=>assert.fail('Landing does not access state or authentication')});
 const html=await(await edge.fetch(new Request(base))).text();
 for(const path of ['open-world','account#desk','services','telecom','elections'])assert.ok(html.includes('href="/'+path+'"'));
 assert.doesNotMatch(html,/api\/world\/transit|四站/);
 assert.equal((await edge.fetch(new Request(base,{method:'HEAD'}))).body,null);
 assert.equal((await edge.fetch(new Request(base,{method:'POST'}))).status,405);
});
test('old map aliases point at owner authorization, and service routes are not served here',async()=>{
 const seen=[],edge=world63CutoverRouter({fetch(req,env){seen.push([req.url,env]);return new Response(null,{status:401});}});
 for(const p of ['/map','/map/','/open-world/','/city2d','/city2d/']){
  const r=await edge.fetch(new Request(base+p+'?discard=1'));assert.equal(r.status,302);assert.equal(r.headers.get('location'),'/open-world');
 }
 assert.equal((await edge.fetch(new Request(base+'/open-world'),{id:1})).status,401);
 assert.deepEqual(seen,[[base+'/open-world',{id:1}]]);
 for(const p of ['/services','/telecom','/elections','/api/world/transit','/api/world/clock'])
  assert.equal((await edge.fetch(new Request(base+p))).status,404);
});

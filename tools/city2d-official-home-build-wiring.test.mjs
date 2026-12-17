import assert from 'node:assert/strict';
import test from 'node:test';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';

const origin='https://xile.example';
const path='/api/world/world63/home-build';
const ownerEnv={WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
const mapHeader={'X-Xile-Map-Mode':'national-63'};
function make(pathname,opt){return new Request(origin+pathname,opt)}

test('the formal residential layout path is owner-gated and never falls back to a preview path',async()=>{
 const app=world63CutoverRouter(world63OwnerEntry({}));
 for(const denied of ['/api/world/build','/api/world/world63/home-build/other']){
  const result=await app.fetch(make(denied,{headers:mapHeader}),ownerEnv);
  assert.equal(result.status,404);
 }
 const disabled=await app.fetch(make(path,{headers:mapHeader}),{});
 assert.equal(disabled.status,404);
 const noMap=await app.fetch(make(path),ownerEnv);
 assert.equal(noMap.status,403);
 const ambiguous=await app.fetch(make(path+'?unit=101',{headers:mapHeader}),ownerEnv);
 assert.equal(ambiguous.status,400);
 const method=await app.fetch(make(path,{method:'PUT',headers:mapHeader}),ownerEnv);
 assert.equal(method.status,405);
 assert.equal(method.headers.get('Allow'),'GET, POST');
 for(const reqHeaders of [
  {...mapHeader,origin:'https://not-xile.example','content-type':'application/json'},
  {...mapHeader,origin,'content-type':'text/plain'}
 ]){
  const wrong=await app.fetch(make(path,{method:'POST',headers:reqHeaders,body:'{}'}),ownerEnv);
  assert.equal(wrong.status,403);
  assert.match(wrong.headers.get('Cache-Control'),/private.*no-store/);
 }
});

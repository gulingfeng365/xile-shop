import assert from 'node:assert/strict';
import test from 'node:test';
import {apartment,wards} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';

import {startNativeResumeFixture} from './isolated-lineage-native-resume-fixture.mjs';

(national?test:test.skip)('actual isolated reads resume for the same already-assigned native role without creating a continuation',async t=>{
 const {before,after,rq,read,useNativeSnapshot,home,unit,original,native,generation,options}=await startNativeResumeFixture(t);
 const [preA,preB]=[read(before),read(after)];
 const originalGET=await rq(home);assert.equal(originalGET.status,200);const oldHome=await originalGET.json();
 assert.equal((await (await rq(options)).json()).code,'native-role-required');
 useNativeSnapshot(); // read a pre-existing native snapshot; no data write
 const post=await rq(options);assert.equal(post.status,409);
 assert.deepEqual(await post.json(),{status:'waiting',code:'native-role-no-eligible-event',returnTo:'/open-world',
  readOnly:true,options:[],personalCategories:[]});
 const html=await rq(options,'text/html');assert.equal(html.status,409);
 assert.match(await html.text(),/已核验当前角色，但没有可接续的历史记录，可返回原角色/);
 const postGET=await rq(home);assert.equal(postGET.status,200);const nativeHome=await postGET.json();
 const strip=({layoutScope,...x})=>x;
 assert.equal(nativeHome.unit,apartment(unit).id+':1');assert.notEqual(nativeHome.layoutScope,oldHome.layoutScope);
 assert.deepEqual(strip(nativeHome),strip(oldHome));assert.equal(nativeHome.revision,2);
 const execute=await rq('/__lineage_qa/execute','application/json',
  {terminal:'no-verified-history-for-alive-role',intent:'not-a-real-intent',basis:{}});
 assert.equal(execute.status,404);
 assert.deepEqual(read(before),preA);assert.deepEqual(read(after),preB);
 const restored=JSON.parse(preB.body);assert.equal(preA.uid,preB.uid);
 assert.equal(restored.cid,native);assert.equal(restored.generation,generation);
 assert.deepEqual(restored.lease,original.lease);assert.equal(restored.leasedHomeBuild.diff,original.leasedHomeBuild.diff);
});

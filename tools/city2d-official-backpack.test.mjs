import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchOfficialBackpack,mapBackpackRows,officialBackpackURL} from '../site/city2d-official-backpack.js';
const sample={source:'official-owned-sku',access:'read-only',items:[{id:'a',name:'苹果',quantity:2}],truncated:false};
test('the read uses only current session at canonical URL; no caller-supplied player or fallback inventory',async()=>{
 const signal=new AbortController().signal;
 const result=await fetchOfficialBackpack({signal,fetcher:(path,options)=>{
  assert.equal(path,officialBackpackURL);
  assert.deepEqual(options,{cache:'no-store',credentials:'same-origin',signal});
  return Response.json(sample);
 }});
 assert.deepEqual(result,{items:sample.items,truncated:false});
 await assert.rejects(fetchOfficialBackpack({fetcher:()=>new Response(null,{status:401})}),{status:401});
 await assert.rejects(fetchOfficialBackpack({fetcher:()=>Response.json({...sample,items:[...sample.items,...sample.items]})}),/不完整/)
});
test('map possessions are listed from actual player data, separately from the official shop',()=>{
 assert.deepEqual(mapBackpackRows({me:{bag:{0:1,1:0,2:-2,'3junk':8}}},[{product:'地图营养餐'},{product:'饮品'}]),[{name:'地图营养餐',quantity:1}]);
 assert.deepEqual(mapBackpackRows({admission:'new-player'},[{product:'地图营养餐'}]),[])
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfficialAnnouncementDirectory,attachOfficialAnnouncements} from './official-announcement-directory.mjs';
const id='c38-ref-q1',h='a'.repeat(64),title='游戏住房公投';
const row={id,registry:h,commitment:h,plan_digest:h,manifest_digest:h,manifest_json:'{}'};
function config(extra={}){
 return {db:{prepare:sql=>{assert.match(sql,/publication_revoked/);return {all:async()=>({results:[row]})};}},
  isReleaseEnabled:()=>true,verifyPublishedTitle:x=>({verified:true,...x,title}),readProgress:()=>({available:true,source:'official',id,phase:'counting'}),...extra};
}
test('adds real, already-published official announcement without changing old elections',async()=>{
 const read=createOfficialAnnouncementDirectory(config());
 const legacy={elections:[{id:'existing'}],authenticated:true};
 const run=attachOfficialAnnouncements({legacyEndpoint:async()=>Response.json(legacy),list:read});
 const r=await run(new Request('https://example.test/api/elections'));
 assert.deepEqual(await r.json(),{...legacy,officialReferendums:[{id,title}]});
 assert.equal(r.headers.get('cache-control'),'private, no-store');
});
test('disabled, unverified, synthetic, or cross-contest entries do not appear',async()=>{
 for(const x of [{isReleaseEnabled:()=>false},{verifyPublishedTitle:()=>({verified:false,title})},
  {readProgress:()=>({available:true,source:'test',id,phase:'counting'})},
  {readProgress:()=>({available:true,source:'official',id:'c38-ref-wrong',phase:'open'})}]){
  assert.deepEqual(await createOfficialAnnouncementDirectory(config(x))(),[]);
 }
});

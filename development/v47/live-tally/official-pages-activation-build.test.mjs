import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assembleOfficialPages,packOfficialPagesGraph} from './official-pages-activation-build.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const legacy=`const listSQL=\`
      SELECT e.* FROM civic_publications p JOIN civic_elections e ON e.id=p.election_id CROSS JOIN clock c
      ORDER BY t\`;
function v(){
    if(!equalText(tag,voterTag)) return reply({error:'登录状态已改变，请刷新页面后重新确认。'},409);
}
function currentUser(){} function sha256(){}
const pages_template_worker_default={fetch(){}};
export {
 pages_template_worker_default as default
};\n`;
const runtime='export async function resolveNationalPages(){throw Error("test artifact deliberately disabled");}';
const input={legacySource:legacy,legacySha256:sha(legacy),runtimeSource:runtime,runtimeSha256:sha(runtime)};
test('binds exact runtime bytes, legacy identity and the official gateway',()=>{
 const x=assembleOfficialPages(input);
 assert.equal(x.legacySha256,sha(legacy));
 assert.notEqual(x.quarantinedSha256,x.releaseSha256);
 assert.match(x.modules['index.js'],/WHERE e.id NOT GLOB 'c38-ref-\*'/);
 assert.match(x.modules['index.js'],/currentUser,sha256/);
 assert.match(x.modules['index.js'],/export default \{fetch:dispatchOfficialPages\}/);
 assert.equal(x.modules['official-pages-config.mjs'],runtime);
 assert.deepEqual(x,assembleOfficialPages(input));
});
test('different runtime or legacy byte chain is refused',()=>{
 assert.throws(()=>assembleOfficialPages({...input,runtimeSource:runtime+'\n'}),/runtime/);
 assert.throws(()=>assembleOfficialPages({...input,legacySource:legacy+'\n'}),/baseline/);
});
test('graph requires all static imports, pins byte content and accepts only private local modules',()=>{
 const a=assembleOfficialPages(input);
 const fixtures={'official-pages-dispatch.mjs':'export const createOfficialPagesDispatch=()=>null;',
  'official-r-launch-world.mjs':"import {ok} from './helper.mjs';\nexport const createNationalWorkerRoute=()=>ok;",
  'helper.mjs':'export const ok=true;'};
 const good=packOfficialPagesGraph({assembled:a,readModule:n=>fixtures[n]});
 assert.equal(Object.keys(good.files).length,5);
 assert.notEqual(good.graphSha256,packOfficialPagesGraph({assembled:a,readModule:n=>fixtures[n]+'\n'}).graphSha256);
 assert.throws(()=>packOfficialPagesGraph({assembled:a,readModule:n=>n==='helper.mjs'?undefined:fixtures[n]}),/missing/);
 assert.throws(()=>packOfficialPagesGraph({assembled:a,readModule:n=>n==='helper.mjs'?"import x from '../private.mjs';":fixtures[n]}),/unapproved/);
});

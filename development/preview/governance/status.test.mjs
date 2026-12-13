import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPreviewGovernance} from './status.mjs';
const id='qa-preview-1234567890123', host='https://preview.xile-shop.pages.dev', url=host+'/api/preview-governance/status';
const env={XILE_PREVIEW_MODE:'isolated-preview-only',XILE_ELECTION_DB:{prepare(){}}};
const verified={state:'certified',id,outcome:'pass',combined:{yes:4,no:2},digest:'not-exposed',signature:'not-exposed'};
test('serves only projected signed certified aggregates',async()=>{
 const f=buildPreviewGovernance({fixture:{id},readCertificate:async()=>verified});
 const rsp=await f(new Request(url),env), x=await rsp.json();
 assert.equal(rsp.status,200);assert.equal(x.scope,'test');assert.equal(x.phase,'certified');
 assert.deepEqual(x.combined,{yes:4,no:2});assert.equal(Object.hasOwn(x,'signature'),false);assert.equal(Object.hasOwn(x,'digest'),false);
 assert.match(rsp.headers.get('cache-control'),/no-store/);
});
test('does not read unknown IDs, mutations or production bindings',async()=>{
 const f=buildPreviewGovernance({fixture:{id},readCertificate:async()=>{throw Error('must not be called');}});
 assert.equal((await f(new Request(url+'?id=prod-1'),env)).status,404);
 assert.equal((await f(new Request(url,{method:'POST'}),env)).status,405);
 assert.equal((await f(new Request(url),{...env,XILE_PREVIEW_MODE:'production'})).status,503);
 assert.equal(await f(new Request(host+'/elections'),env),null);
});
test('untrusted or absent certificate does not masquerade as a result',async()=>{
 const f=buildPreviewGovernance({fixture:{id},readCertificate:async()=>null});
 assert.equal((await f(new Request(url),env)).status,404);
});

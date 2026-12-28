import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {releasedWorld63Floor,inspectWorld63Artifact,diffWorld63Artifacts,reviewWorld63ArtifactPreservation} from './world63-artifact-preservation.mjs';

// Actual public names only; every module and asset byte is synthetic.
// No production code, secrets, account data, credentials, or network.
const enc=s=>gzipSync(Buffer.from(s)).toString('base64');
const assets=new Map(releasedWorld63Floor.assets.map(p=>[p,enc('synthetic asset '+p)]));
const auxiliaries=new Map(releasedWorld63Floor.modules.filter(n=>n!=='worker.js').map(n=>[n,'export const synthetic='+JSON.stringify(n)+';']));
const first='/city2d.js',other='/city2d-academic-vocational-panel.js',aux='formal-household-economy.mjs';
const runtime='const artificialBehavior = "preserve me";';
function pack(a=assets,code=runtime,m=auxiliaries){
 const main=code+'\nconst files = '+JSON.stringify(Object.fromEntries(a))+';\nexport default {fetch(){return new Response(artificialBehavior)}};';
 return new Map([['worker.js',main],...m])
}
const originalParts=pack(),parent=await inspectWorld63Artifact(originalParts);
const inspect=async ({a=assets,code=runtime,m=auxiliaries}={})=>inspectWorld63Artifact(pack(a,code,m));
const approved=async candidate=>diffWorld63Artifacts(parent,candidate);

test('released floor names all retained and exact baseline identity accepts',async()=>{
 assert.equal(parent.modules.length,37);assert.equal(parent.assets.length,266);
 const same=await inspectWorld63Artifact(originalParts),expect=await approved(same),r=await reviewWorld63ArtifactPreservation(parent,same,expect);
 assert.equal(r.ok,true);assert.equal(r.disposition,'artifact-preserved');assert.deepEqual(r.actual.modules,[]);assert.deepEqual(r.actual.assets,[]);assert.equal(r.actual.runtime,null);
});
test('single explicitly reviewed asset change may alter raw main but not executable runtime',async()=>{
 const a=new Map(assets);a.set(first,enc('synthetic intentional alteration'));const candidate=await inspect({a}),expect=await approved(candidate),r=await reviewWorld63ArtifactPreservation(parent,candidate,expect);
 assert.equal(r.ok,true);assert.deepEqual(r.actual.modules.map(x=>x.name),['worker.js']);assert.deepEqual(r.actual.assets.map(x=>x.path),[first]);assert.equal(r.actual.runtime,null);assert.equal(parent.runtimeSha256,candidate.runtimeSha256);
});
test('unreviewed asset/module or runtime changes are blocked even with expected counts',async()=>{
 const a=new Map(assets);a.set(first,enc('synthetic intentional alteration'));const intended=await inspect({a}),expect=await approved(intended);
 const b=new Map(a);b.set(other,enc('unrelated replacement'));const unexpectedAsset=await inspect({a:b});
 const m=new Map(auxiliaries);m.set(aux,'export const unrelated=true;');const unexpectedModule=await inspect({a,m});
 const unexpectedCode=await inspect({a,code:'const artificialBehavior = "silently lost";'});
 for(const c of [unexpectedAsset,unexpectedModule,unexpectedCode]){
  assert.equal(c.modules.length,parent.modules.length);assert.equal(c.assets.length,parent.assets.length);
  const r=await reviewWorld63ArtifactPreservation(parent,c,expect);assert.equal(r.ok,false);assert.ok(r.errors.some(e=>e.code==='unreviewed-delta-or-pin'));
 }
 assert.notEqual(unexpectedCode.runtimeSha256,parent.runtimeSha256);
});
test('source-only rebuild shape drops real identified packed module/asset names and is rejected even with declared removals',async()=>{
 const a=new Map(assets);
 for(const p of ['/city2d-academic-vocational-panel.js','/city2d-area-budget.js','/city2d-area-prices.js','/city2d-birth-trial.js','/city2d-rural-parcel-manifest.js','/city2d-rural-visit-layout.js','/city2d-rural-visit.js','/world63-pop-catalog-staffing-ui.js','/city2d-confirmed-bus.js','/city2d-private-motion-ui.js','/city2d-isolated-lake-ui.js','/city2d-isolated-login-ui.js'])a.delete(p);
 const rebuilt=await inspect({a,m:new Map()}),r=await reviewWorld63ArtifactPreservation(parent,rebuilt,await approved(rebuilt));
 assert.equal(rebuilt.modules.length,1);assert.equal(rebuilt.assets.length,254);assert.equal(r.ok,false);
 const miss=r.errors.find(e=>e.code==='released-inventory-missing'&&e.which==='candidate');assert.equal(miss.modules.length,36);assert.equal(miss.assets.length,12);
 const removed=r.errors.find(e=>e.code==='released-part-removed');assert.equal(removed.modules.length,36);assert.equal(removed.assets.length,12);
});
test('same count with a renamed critical item or stale parent still blocks',async()=>{
 const a=new Map(assets);a.delete(other);a.set('/city2d-synthetic-substitute.js',enc('substitute'));const c=await inspect({a});
 assert.equal(c.assets.length,parent.assets.length);
 assert.equal((await reviewWorld63ArtifactPreservation(parent,c,await approved(c))).ok,false);
 assert.equal((await reviewWorld63ArtifactPreservation(c,c,await diffWorld63Artifacts(c,c))).ok,false);
});
test('gzip repack with unchanged decompressed bytes is still exact intended delta',async()=>{
 const a=new Map(assets),bytes=Buffer.from(a.get(first),'base64');bytes[4]^=1;a.set(first,bytes.toString('base64'));
 const c=await inspect({a}),expect=await approved(c),change=expect.assets[0];
 assert.equal(change.before.sha256,change.after.sha256);assert.notEqual(change.before.packedSha256,change.after.packedSha256);
 assert.equal(expect.runtime,null);assert.equal((await reviewWorld63ArtifactPreservation(parent,c,expect)).ok,true);
 const fake={...expect,assets:[]};assert.equal((await reviewWorld63ArtifactPreservation(parent,c,fake)).ok,false);
});
test('exact reviewed additions and runtime changes are allowed but do not confer permission',async()=>{
 const a=new Map(assets);a.set('/synthetic-new-asset.js',enc('new synthetic'));
 const m=new Map(auxiliaries);m.set('synthetic-extra.mjs','export default 1');
 const c=await inspect({a,m,code:'const artificialBehavior = "explicitly reviewed change";'}),expect=await approved(c),r=await reviewWorld63ArtifactPreservation(parent,c,expect);
 assert.equal(r.ok,true);assert.equal(r.disposition,'artifact-preserved');assert.ok(r.actual.runtime);assert.ok(r.actual.modules.some(x=>x.name==='synthetic-extra.mjs'&&x.before===null));assert.ok(r.actual.assets.some(x=>x.path==='/synthetic-new-asset.js'&&x.before===null));
});
test('duplicate module, duplicate asset, malformed/second asset object, bad gzip and missing main fail closed',async()=>{
 await assert.rejects(inspectWorld63Artifact([...originalParts,['worker.js','duplicate']]),/duplicate/);
 const main=originalParts.get('worker.js'),slot=JSON.stringify(first)+':'+JSON.stringify(assets.get(first)),badMain=main.replace(slot,slot+','+slot);
 for(const broken of [badMain,main.replace('const files = {','const files = {"unparsed":"x",'),main+'const extra={'+slot+'};',main.replace(JSON.stringify(assets.get(first)),JSON.stringify(Buffer.from(assets.get(first),'base64').subarray(0,8).toString('base64')))]){
  const m=new Map(originalParts);m.set('worker.js',broken);await assert.rejects(inspectWorld63Artifact(m));
 }
 await assert.rejects(inspectWorld63Artifact(new Map(auxiliaries)),/missing worker.js/);
});
test('untrusted or malformed pin/manifest/expected delta fails even with valid arrays',async()=>{
 const next=await inspect(),expect=await approved(next);
 for(const bad of [{...expect,parentManifestSha256:'a'.repeat(64)},{...expect,candidateManifestSha256:'b'.repeat(64)},{...expect,extra:'authority'},{...expect,extra:undefined},null])assert.equal((await reviewWorld63ArtifactPreservation(parent,next,bad)).ok,false);
 const badParent={...parent,modules:[...parent.modules].reverse()};
 assert.equal((await reviewWorld63ArtifactPreservation(badParent,next,expect)).ok,false);
 const forged={...parent,runtimeSha256:'c'.repeat(64)};
 assert.equal((await reviewWorld63ArtifactPreservation(forged,next,expect)).ok,false);
});

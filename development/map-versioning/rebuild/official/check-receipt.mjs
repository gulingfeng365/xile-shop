// Offline consistency check. Verifies packaged bytes and recorded outcomes.
// This cannot establish the current head or authenticate a player.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
const [worker,directory=resolve(import.meta.dirname,'../review/evidence'),atlas]=process.argv.slice(2);
assert(worker,'expected WORKER_BUNDLE [EVIDENCE [ATLAS]]');
const read=(dir,name)=>readFileSync(join(dir,name));
const get=key=>JSON.parse(read(directory,key+'.json'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const receipt=get('official-release'),prior=get('official-preflight');
const tests=get('tests'),pin=get('pin'),transfer=get('official-transfer');
const bytes=read(worker,'handoff.json'),bundle=JSON.parse(bytes);
assert.equal(receipt.format,'xl-map-02-official-release-v1');
for(const x of [receipt,tests,transfer,bundle,get('worker'),get('viewer')])assert.deepEqual(x.pin,pin);
for(const x of [tests,prior,receipt,transfer,get('worker')])assert.equal(hash(bytes),x.bundleDigest);
assert.equal(receipt.sourceTree,prior.tree);
assert.equal(receipt.releaseDigest,prior.releaseDigest);
assert.equal(receipt.scriptBytes,prior.total);
assert.equal(prior.runtimeDigest,transfer.runtimeDigest);
assert.equal(receipt.modules,receipt.retainedModules+2);
assert.equal(receipt.predecessor.version,prior.predecessor);
assert.equal(receipt.predecessor.deployment,prior.deployment);
assert.notEqual(receipt.predecessor.version,receipt.version);
assert.equal(receipt.percentage,100);
assert(Object.values(receipt.checks).every(x=>x===true)&&Object.values(receipt.guard).every(x=>x===true));
assert.equal(receipt.route.pattern,new URL(receipt.scope).origin+bundle.prefix+'*');
assert(receipt.bindings.workerFirst&&!receipt.bindings.rawPublicAccess);
assert.equal(bundle.districtIds.length,296);
assert.equal(new Set(bundle.districtIds).size,296);
const expected=new Set(['manifest.json','directory.json',...bundle.districtIds.map(k=>'districts/'+k+'.json')]);
let size=0;
for(const row of bundle.resources){
 assert(expected.delete(row.path)&&/^[a-zA-Z0-9/-]+\.json$/.test(row.path));
 const data=read(worker,'map/'+row.path);
 assert.equal(data.length,row.bytes);
 assert.equal(hash(data),row.digest);
 if(row.path==='manifest.json')assert.equal(hash(data),pin.manifestDigest);
 size+=data.length;
}
assert.equal(expected.size,0);
assert.equal(size,receipt.bindings.bytes);
assert.equal(bundle.resources.length,receipt.bindings.objects);
const {sha256,observed}=receipt.publicChecks;
const required=new Map(Object.entries({entry:303,manifest:401,district:401,directory:401,pose:401,metro:401,search:401,
 guide:401,unknown:404,sealed:404,deniedHTML:404,main:200,style:200,buildStyle:200,art:200,program:200,journey:200,layout:200,core:200}));
for(const {tag,status,bytes} of observed){
 assert.equal(status,required.get(tag));
 assert(required.delete(tag));
 if(status===200)assert(bytes>0);
}
assert.equal(required.size,0);
const browser=JSON.parse(read(worker,'owner-assets.json')),seen=new Set();
const overlays=new Set(['/city2d.js',...['art','crowd','junction','orbit','perspective','residential-units',
 'streets','traffic','rural-shard-index','rural-district-shard-loader'].map(k=>'/city2d-'+k+'.js')]);
const prefix=bundle.browser.prefix.slice('/world63-assets'.length,-1);
let identical=0;
assert.equal(sha256.length,prior.added+prior.modified);
for(const {file,digest,bytes} of sha256){
 assert(!seen.has(file)&&/^[0-9a-f]{64}$/.test(digest)&&bytes>0);
 seen.add(file);
 if(overlays.delete(file))continue; // Composed with the site's own version, not distributed here.
 const raw=gunzipSync(Buffer.from(browser[prefix+file],'base64'));
 assert.equal(raw.length,bytes);
 assert.equal(hash(raw),digest);
 identical++;
}
assert.equal(overlays.size,0);
assert.equal(identical,prior.added);
for(const [group,key] of [['rebuild','core'],['shared','shared']]){
 const g=tests[group];
 assert.equal(g.skipped+g.failed,0);
 assert.equal(g.files,g.results.length);
 assert.equal(g.results.reduce((n,t)=>n+t.passed,0),receipt.verifiedOffline[key]);
}
assert.equal(receipt.verifiedOffline.additional,prior.workerTest.integration);
assert.equal(transfer.actions.filter(a=>a==='board').length,2);
assert.equal(transfer.actions.filter(a=>a==='alight').length,2);
assert.equal(transfer.resumedRideChecks,2);
assert.equal(transfer.journeyRows,1);
assert.equal(transfer.errors,0);
if(atlas)assert.equal(hash(readFileSync(atlas)),get('viewer').digest);
console.log(JSON.stringify({ok:true,scope:'offline',version:receipt.version,mapFiles:bundle.resources.length,
 recordedHTTP:observed.length,recordedHashes:seen.size,independentlyMatched:identical,atlas:!!atlas}));

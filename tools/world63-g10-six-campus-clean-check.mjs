// Offline reproduction of the exact live six campus panel, gate and runtime.
// Original archived release is immutable. No deployed data or account is touched.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {archive,decodeArchived,readPanel} from './compose-world63-g10-vocational-campus.mjs';
import {composeVocationalReadCompaction,reverseVocationalReadCompaction} from './compose-world63-g10-vocational-read-compact.mjs';
import {canonicalCampusRuntime,reverseCampusRuntime} from './xl32-g08-campus-canonical-kindergarten.mjs';
import {compactCampusViews,reverseCampusViews} from './compose-world63-g10-campus-view-reads.mjs';
import {campusPanel,logicSlots,routePaths,bindingNames} from './compose-world63-g10-six-campus.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(readFileSync(resolve(root,'development/releases/g08-campus-r825/six-campus-source-manifest.json'),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const gitBlob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const rawArgs=process.argv.slice(2),releases=rawArgs.filter(s=>s.startsWith('--release=')),arg=rawArgs.filter(s=>!s.startsWith('--release='));
if(releases.length>1||arg.length>2||arg.some(s=>s.startsWith('--')))throw Error('usage: node tools/world63-g10-six-campus-clean-check.mjs [--release=R825|--release=R829] [verified-original-chunks-dir] [output-runtime-file]');
const release=releases[0]?.slice('--release='.length)??'R825';if(!['R825','R829'].includes(release))throw Error('unsupported exact school runtime release');
function archiveRead(path){
 if(arg[0])return readFileSync(resolve(arg[0],basename(path)),'utf8');
 const result=spawnSync('git',['show',manifest.original.ref+':'+path],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});
 if(result.status!==0)throw Error('missing original archived Git object at '+manifest.original.ref+'; fetch the immutable original ref or supply verified chunks directory');
 return result.stdout;
}
function checkSource(path,wanted,value){const source=readFileSync(resolve(root,path),'utf8');assert.equal(sha(source),wanted);assert.equal(source,value);const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});assert.equal(check.status,0,check.stderr);return source;}
assert.equal(archive.ref,manifest.original.ref);assert.equal(archive.runtime.sha256,manifest.original.runtimeSha256);
const initial=decodeArchived(archive.runtime.parts.map(x=>archiveRead(manifest.original.archive+x.name)),archive.runtime).toString('utf8');
assert.equal(sha(initial),manifest.original.runtimeSha256);
const compact=composeVocationalReadCompaction(initial);assert.equal(compact.after,manifest.successor.runtimeStages[0].sha256);assert.equal(reverseVocationalReadCompaction(compact.patched),initial);
const historical=canonicalCampusRuntime(compact.patched);assert.equal(sha(historical),manifest.observedLive.runtimeSha256);assert.equal(reverseCampusRuntime(historical),compact.patched);
let runtime=historical;if(release==='R829'){
 assert.equal(manifest.laterRevision.release,release);assert.equal(manifest.laterRevision.inputSha256,sha(historical));const viewCompact=compactCampusViews(historical);
 assert.equal(viewCompact.before,manifest.laterRevision.inputSha256);assert.equal(viewCompact.after,manifest.laterRevision.sha256);assert.equal(viewCompact.after,manifest.laterRevision.observedLive.runtimeSha256);assert.equal(reverseCampusViews(viewCompact.runtime),historical);runtime=viewCompact.runtime;
}
let checked=spawnSync(process.execPath,['--input-type=module','--check'],{input:runtime,encoding:'utf8',maxBuffer:1024*1024});assert.equal(checked.status,0,checked.stderr);
checkSource(manifest.successor.panelSource,manifest.successor.panelSha256,campusPanel);
checkSource(manifest.successor.gateSource,manifest.successor.gateSha256,logicSlots[0][1]);
assert.equal(sha(readPanel()),manifest.successor.legacySinglePanelSha256);
assert.equal(logicSlots.length,6);assert.equal(routePaths.length,5);assert.equal(bindingNames.length,5);
for(const [index,s] of Object.entries(manifest.seeds)){
 const compressed=index==='0'?readFileSync(resolve(root,s.path),'utf8'):archiveRead(s.path);
 assert.equal(gitBlob(compressed),s.gitBlob);
 const raw=gunzipSync(Buffer.from(compressed,'base64'));assert.equal(sha(raw),s.sha256);
 const seed=JSON.parse(raw);assert.equal(seed.created.index,Number(index));assert.equal(seed.scope,manifest.scope);assert.equal(seed.groups.length,8);assert.equal(seed.groups.flat().length,102);assert.equal(Object.keys(seed.expected).length,20);
}
if(arg[1])writeFileSync(resolve(arg[1]),runtime,{flag:'wx'});
console.log(JSON.stringify({release,historicalRuntime:sha(historical),sourcePanel:manifest.successor.panelSha256,sourceGate:manifest.successor.gateSha256,oldRuntime:sha(initial),compactRuntime:compact.after,rebuiltRuntime:sha(runtime),legacyPanelUnchanged:true,seedArchivesVerified:6,logicSlots:logicSlots.length,exactRollback:true}));

// Source-only CLI. No game startup. Actual immutable modules directory required.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {actualR1264} from './compose-r1264-native-bridge-wet-mask.mjs';
import {prepareR1264FormalModelCaptions,expectedCaptionFrames} from './compose-r1264-formal-model-captions-full.mjs';
const dir=process.argv[2];assert.ok(dir,'actual immutable module directory required');
const modules=new Map(readdirSync(dir).filter(n=>n.endsWith('.js')||n.endsWith('.mjs')).map(n=>[n,readFileSync(join(dir,n),'utf8')]));
assert.equal(modules.size,72);
const tmp=mkdtempSync(join(tmpdir(),'r1264-label-static-'));
for(const optional of [false,true]){
 const q=await prepareR1264FormalModelCaptions({originalModules:modules,observed:actualR1264,optional});
 assert.equal(q.proof.entry,expectedCaptionFrames[optional?'optional':'solo'].entry);
 assert.equal(q.proof.frame,expectedCaptionFrames[optional?'optional':'solo'].frame);
 const entry=join(tmp,optional?'combined.mjs':'solo.mjs');writeFileSync(entry,q.stage.entry);
 assert.equal(spawnSync(process.execPath,['--check',entry],{stdio:'inherit'}).status,0);
 for(const path of q.proof.changedSlots){const k=JSON.stringify(path)+':"',i=q.stage.entry.indexOf(k),start=i+k.length,end=q.stage.entry.indexOf('"',start);assert.ok(i>=0&&i===q.stage.entry.lastIndexOf(k));const raw=await new Response(new Blob([Uint8Array.from(atob(q.stage.entry.slice(start,end)),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();const file=join(tmp,path.slice(1)+'.mjs');writeFileSync(file,raw);assert.equal(spawnSync(process.execPath,['--check',file],{stdio:'inherit'}).status,0)}
}
await assert.rejects(prepareR1264FormalModelCaptions({originalModules:modules,observed:{...actualR1264,percentage:99}}));
const tampered=new Map(modules);tampered.set('world63-map296-entry.mjs',tampered.get('world63-map296-entry.mjs')+' ');
await assert.rejects(prepareR1264FormalModelCaptions({originalModules:tampered,observed:actualR1264}));
console.log('Source-only exact frame and syntax gates PASS; not official gameplay QA.');

// Build the independent national runtime only. Never generate/import seed SQL,
// contact D1, acquire a release slot, read credentials or deploy.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url)),out=process.argv[2];
const expected='c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce';
assert.ok(out);
const esbuild=process.env.ESBUILD_PACKAGE?await import(pathToFileURL(process.env.ESBUILD_PACKAGE).href):await import('esbuild');
const entry=join(root,'development/society/world63-pop-national-gateway.mjs');
const bundle=await esbuild.build({absWorkingDir:root,entryPoints:[entry],format:'esm',bundle:true,platform:'browser',write:false,plugins:[{name:'exact-national-grid',setup(b){b.onLoad({filter:/city2d-grid\.js$/},e=>{
 const x=readFileSync(e.path,'utf8'),anchor="export const national=typeof document==='undefined'\n ?globalThis.process?.env?.CITY_NATIONAL==='1':document.documentElement.dataset.nation==='63';";
 if(x.split(anchor).length!==2)throw Error('exact grid anchor mismatch');return {contents:x.replace(anchor,'export const national=true;'),loader:'js',resolveDir:dirname(e.path)};
})}}]});
const packed=bundle.outputFiles[0].text,sha=createHash('sha256').update(packed).digest('hex');
assert.equal(sha,expected,'recheck source or bundler; do not accept an unverified release artifact');
assert.ok(!packed.includes('initializeNationalD1')&&!packed.includes('seed-incomplete-or-existing'));
assert.ok(packed.includes('fetchNationalPopulationPilot')&&packed.includes('synthetic-national-learning-v2'));
mkdirSync(out,{recursive:true});writeFileSync(join(out,'pop-national-runtime.mjs'),packed,{flag:'wx',mode:0o600});
console.log(JSON.stringify({runtimeBytes:Buffer.byteLength(packed),runtimeSHA:sha,esbuild:esbuild.version,bootstrap:false}));

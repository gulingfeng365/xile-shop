// Exact dynamic-basis local builder for #524/#528/#608.
// Never uploads, activates a database, or accesses production credentials.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [before,sha,oldModules,output]=process.argv.slice(2);
assert.ok(before&&/^[0-9a-f]{64}$/.test(sha)&&oldModules&&output&&process.env.XILE_POP_ESBUILD_MODULE,'Usage: node exact-build.mjs ACTIVE_MAIN ACTIVE_SHA PRIOR_MODULE_DIR NEW_OUTPUT_DIR');
const src=dirname(fileURLToPath(import.meta.url)),repo=resolve(src,'../..'),out=resolve(output);
assert.ok(!existsSync(out),'output directory must be new');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(readFileSync(before)),sha,'unexpected official main preimage');
const oldHashes={
 'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035',
 'pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8',
 'pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803',
 'pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c',
 'pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5'
};
for(const [name,expected] of Object.entries(oldHashes))assert.equal(hash(readFileSync(join(oldModules,name))),expected,name);
mkdirSync(out,{recursive:true});
const main=join(out,'candidate-main.mjs'),runtime=join(out,'pop-catalog-staffing-runtime.mjs'),manifestPath=join(out,'asset-manifest.json');
const patch=spawnSync('python3',[join(src,'world63-pop-catalog-staffing-exact-cache.py'),resolve(before),main,resolve(repo,'site/world63-pop-catalog-staffing-ui.js'),'--sha',sha,'--manifest',manifestPath],{encoding:'utf8'});
assert.equal(patch.status,0,patch.stderr||patch.stdout);
const {build,version}=await import(pathToFileURL(resolve(process.env.XILE_POP_ESBUILD_MODULE)).href);assert.equal(version,'0.28.2');
const built=await build({absWorkingDir:repo,entryPoints:[join(src,'world63-pop-catalog-staffing-gateway.mjs')],bundle:true,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1" }}'},outfile:runtime,metafile:true});
const inputs=Object.keys(built.metafile.inputs).sort();
assert.ok(inputs.every(name=>!name.startsWith('<')||name==='<define:globalThis.process>'),'unexpected virtual build input');
const depHashes=Object.fromEntries(inputs.filter(name=>!name.startsWith('<')).map(name=>{const path=resolve(repo,name.replace(/\?v=[\w.-]+$/,''));assert.ok(path.startsWith(repo+'/'),'dependency outside source');return [name,hash(readFileSync(path))]}));
for(const file of [main,runtime]){const check=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(check.status,0,check.stderr);}
const manifest={formalDeployment:false,baseline:sha,priorModules:oldHashes,main:hash(readFileSync(main)),runtime:hash(readFileSync(runtime)),esbuild:version,dependencySha256:depHashes,assets:JSON.parse(readFileSync(manifestPath,'utf8'))};
writeFileSync(join(out,'release-hashes.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({...manifest,dependencySha256:undefined}));

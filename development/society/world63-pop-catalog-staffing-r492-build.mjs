// R492 exact build only. Does not fetch, deploy, or bind anything.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const [inputDir,outputDir]=process.argv.slice(2);
if(!inputDir||!outputDir||resolve(inputDir)===resolve(outputDir)||!process.env.XILE_POP_ESBUILD_MODULE)throw Error('require exact source, distinct output, esbuild module');
const hashes={
 'R492-official.mjs':'9cbb0ef7624da19794ece9fc9ee22a94d92177712950ecde600ddf3f703b43b5',
 'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035',
 'pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8',
 'pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803',
 'pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c',
 'pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5'
};
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
for(const [f,hash] of Object.entries(hashes))if(sha(join(inputDir,f))!==hash)throw Error('non-exact R492 component: '+f);
const src=dirname(fileURLToPath(import.meta.url)),ui=resolve(src,'../../site/world63-pop-catalog-staffing-ui.js');
mkdirSync(outputDir,{recursive:true});
const main=resolve(outputDir,'R492-catalog-staffing-candidate.mjs'),runtime=resolve(outputDir,'pop-catalog-staffing-runtime.mjs');
const result=spawnSync('python3',[join(src,'world63-pop-catalog-staffing-r489-patch.py'),join(inputDir,'R492-official.mjs'),main,ui,'--compose'],{encoding:'utf8'});
if(result.status!==0)throw Error(result.stderr||'composition failed');
const {build}=await import(pathToFileURL(resolve(process.env.XILE_POP_ESBUILD_MODULE)).href);
await build({entryPoints:[join(src,'world63-pop-catalog-staffing-gateway.mjs')],bundle:true,format:'esm',platform:'neutral',define:{'globalThis.process':'{ "env": {"CITY_NATIONAL": "1"} }'},outfile:runtime});
const check=spawnSync(process.execPath,['--check',main],{encoding:'utf8'});if(check.status!==0)throw Error(check.stderr||'main syntax failed');
const manifest={formalDeployment:false,input:hashes,output:{'R492-catalog-staffing-candidate.mjs':sha(main),'pop-catalog-staffing-runtime.mjs':sha(runtime)}};
writeFileSync(resolve(outputDir,'release-hashes.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));


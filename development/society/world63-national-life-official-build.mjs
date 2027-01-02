// Build an owner-side host alongside, not into, the original #1316 artifact.
// Original source/checkpoint root is immutable. Never upload from this script.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
const dir=process.argv[2];if(!dir)throw Error('existing build folder required');
const manifest=JSON.parse(readFileSync(join(dir,'manifest.json')));
const code=readFileSync(join(dir,'national-life.mjs')),catalogue=readFileSync(join(dir,'catalogue.json'));
if(hash(code)!==manifest.sha256||hash(catalogue)!==manifest.root)throw Error('original artifact mismatch');
const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
const src=fileURLToPath(new URL('.',import.meta.url));
const plugin={name:'original-model-boundary',setup(b){
 b.onResolve({filter:/world63-national-life-service\.mjs$/},()=>({path:'./national-life.mjs',external:true}));
 b.onResolve({filter:/^\.{1,2}\/.*\.m?js(?:\?v=.*)?$/},({path,resolveDir})=>({path:join(resolveDir,path.split('?')[0]),sideEffects:false}));
}};
const entry=`import {WorkerEntrypoint} from 'cloudflare:workers';
import host,{readOfficialLifeFamily,stepOfficialLife} from './world63-national-life-official-host.mjs';
import {nationalFamilyAuthority} from './world63-national-life-service.mjs';
export default host;
export {stepOfficialLife};
export class NationalLifeHouseholds extends WorkerEntrypoint {
 async readHousehold(q){return readOfficialLifeFamily(this.env,q,nationalFamilyAuthority)}
}`;
const r=await build({stdin:{contents:entry,sourcefile:'national-life-official-entry.mjs',resolveDir:src},plugins:[plugin],bundle:true,
 platform:'browser',format:'esm',target:'es2022',minify:true,metafile:true,write:false,external:['cloudflare:workers'],
 define:{'globalThis.process.env.CITY_NATIONAL':'"1"'}});
if(r.outputFiles.length!==1||Object.values(r.metafile.outputs).some(o=>o.imports.some(i=>!['cloudflare:workers','./national-life.mjs'].includes(i.path))))throw Error('unexpected external');
const owner=r.outputFiles[0].contents;
writeFileSync(join(dir,'national-life-official-owner.mjs'),owner,{flag:'wx'});
const meta={...manifest,officialOwner:'national-life-official-owner.mjs',officialOwnerSha256:hash(owner),officialOwnerBytes:owner.byteLength,defaultEnabled:false};
writeFileSync(join(dir,'official-host-manifest.json'),JSON.stringify(meta,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(meta));


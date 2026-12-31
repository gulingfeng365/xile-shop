// Offline standalone university module/panel only. Never changes a host,
// binding, route, database, account or shared site entry. Use a new directory.
import {createHash} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {resolve,join} from 'node:path';
import {gzipSync} from 'node:zlib';
const root=fileURLToPath(new URL('../',import.meta.url)),hash=x=>createHash('sha256').update(x).digest('hex');
const compiler=await import(process.env.XILE_SCHOOL_ESBUILD_MODULE??'esbuild');
if(compiler.version!=='0.28.2'||process.env.CITY_NATIONAL!=='1'||!process.argv[2])throw Error('CITY_NATIONAL=1 + esbuild 0.28.2 + new output directory required');
const gateway='development/society/world63-academic-service-gateway.mjs',panelSource='development/society/world63-academic-service-panel.mjs';
const result=await compiler.build({absWorkingDir:root,entryPoints:[gateway],bundle:true,write:false,metafile:true,minify:true,charset:'utf8',plugins:[{name:'exact-cache-suffix',setup(b){b.onResolve({filter:/^\..*\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],platform:'browser',format:'esm',target:'es2022',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
if(result.outputFiles.length!==1||Object.values(result.metafile.outputs).some(x=>x.imports.length))throw Error('nonisolated runtime');
const sources=Object.keys(result.metafile.inputs).filter(k=>k!=='<define:globalThis.process>').sort();
if(sources.some(p=>!/^(site|development\/society)\//.test(p)||/\.test\.|fixture|bootstrap\.mjs/.test(p)))throw Error('unexpected runtime source');
const runtime=result.outputFiles[0].text,panel=readFileSync(join(root,panelSource),'utf8');
if(runtime.includes('new-synthetic-academic-database-only')||runtime.includes('disposable-university-native-v1'))throw Error('test bootstrap in runtime');
const manifest={compiler:'esbuild@'+compiler.version,mode:'CITY_NATIONAL=1',scope:'isolated-nonplayer-v1',sourceBaseline:process.env.XILE_SOURCE_PIN??null,inputs:Object.fromEntries(sources.map(p=>[p,hash(readFileSync(join(root,p)))])),runtime:{name:'pop-academic-team-runtime.mjs',sha256:hash(runtime),bytes:Buffer.byteLength(runtime),gzip:gzipSync(runtime).length},panel:{name:'city2d-academic-service-panel.js',sha256:hash(panel)},noHostIntegration:true};
const out=process.argv[2];mkdirSync(out,{mode:0o700});for(const [name,body] of [[manifest.runtime.name,runtime],[manifest.panel.name,panel],['academic-manifest.json',JSON.stringify(manifest,null,2)+'\n']])writeFileSync(join(out,name),body,{flag:'wx',mode:0o600});console.log(JSON.stringify({runtime:manifest.runtime,panel:manifest.panel,inputs:sources.length}));

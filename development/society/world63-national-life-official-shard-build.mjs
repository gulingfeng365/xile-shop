// Package exactly two input shards and a catalogue-only finalizer.
// Every module is anonymous original model data or code. No deployment.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
const [dir,out]=process.argv.slice(2);if(!dir||!out)throw Error('existing model build and new output dir required');
const hash=x=>createHash('sha256').update(x).digest('hex'),manifest=JSON.parse(readFileSync(join(dir,'manifest.json'))),root=manifest.root;
const cat=readFileSync(join(dir,'catalogue.json')),catalogue=JSON.parse(cat);
if(hash(cat)!==root||catalogue.kernelSha!==manifest.kernelSha||catalogue.rows.length!==296)throw Error('source build mismatch');
const all=[{name:'catalogue.json',raw:cat,digest:root},...catalogue.rows.map(r=>({name:'districts/'+r.district+'.json',raw:readFileSync(join(dir,'districts',r.district+'.json')),digest:r.digest}))];
if(all.some(f=>hash(f.raw)!==f.digest))throw Error('source district mismatch');
const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild'),src=fileURLToPath(new URL('.',import.meta.url));
const ranges=[[0,148],[148,296],[296,296]],workers=['xile-national-life-import-a3bdaddd-0','xile-national-life-import-a3bdaddd-1','xile-national-life-import-a3bdaddd-catalogue'];
mkdirSync(out);const shards=[];
for(let index=0;index<3;index++){
 const [a,b]=ranges[index],files=[all[0],...all.slice(1+a,1+b)],folder=join(out,String(index));mkdirSync(folder);
 const modules=[],imports=[],references=[];
 for(let start=0;start<files.length;start+=16){
  const list=files.slice(start,start+16),name='life-inputs-'+String(start/16).padStart(2,'0')+'.mjs',key='input'+start;
  const packed=Object.fromEntries(list.map(f=>[f.name,gzipSync(f.raw).toString('base64')]));
  const code='export default '+JSON.stringify(packed)+';\n';writeFileSync(join(folder,name),code,{flag:'wx'});
  modules.push({name,sha:hash(code),bytes:Buffer.byteLength(code),ascii:true});imports.push('import '+key+" from './"+name+"';");references.push(key);
 }
 const entry=imports.join('\n')+'\n'+
 "import {importNationalLifeShard,shardImportAuthority} from './world63-national-life-official-shard-import.mjs';\n"+
 'const source=Object.assign(Object.create(null),'+references.join(',')+');\n'+
 'const root='+JSON.stringify(root)+',kernelSha='+JSON.stringify(manifest.kernelSha)+',shard='+index+';\n'+
 'const read=async file=>{const raw=source[file];if(!raw)throw Error("unknown-model-input");return new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(raw),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())};\n'+
 'const active=env=>env?.WORLD63_NATIONAL_LIFE_IMPORT==="owner-approved-original-source-shard-v1"&&env.WORLD63_NATIONAL_LIFE_IMPORT_SHARD===String(shard)&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&env.WORLD63_NATIONAL_LIFE_INPUTS?.get&&env.WORLD63_NATIONAL_LIFE_INPUTS?.put;\n'+
 'export async function importOnly(env){if(!active(env))return null;return importNationalLifeShard({archive:env.WORLD63_NATIONAL_LIFE_INPUTS,read,root,kernelSha,shard,enabled:()=>Boolean(active(env))},shardImportAuthority)}\n'+
 'let running=false;export default {fetch(){return Response.json({ok:false,code:"not-found"},{status:404})},async scheduled(_event,env){if(running)return;running=true;try{const r=await importOnly(env);if(r)console.log(JSON.stringify(r))}finally{running=false}}};\n';
 const r=await build({stdin:{contents:entry,sourcefile:'import-shard.mjs',resolveDir:src},bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,write:false,external:modules.map(m=>'./'+m.name)});
 const code=r.outputFiles[0].contents;
 writeFileSync(join(folder,'import-shard.mjs'),code,{flag:'wx'});modules.unshift({name:'import-shard.mjs',sha:hash(code),bytes:code.byteLength,ascii:false});
 shards.push({index,worker:workers[index],start:a,end:b,districts:index===2?296:b-a,finalizer:index===2,modules,packageBytes:modules.reduce((s,m)=>s+m.bytes,0)});
}
const m={root,kernelSha:manifest.kernelSha,modelOnly:true,objects:all.length,bytes:all.reduce((s,f)=>s+f.raw.length,0),shards,objectDigests:all.map(f=>({name:f.name,sha:f.digest,bytes:f.raw.length})),defaultEnabled:false};
writeFileSync(join(out,'sharded-import-manifest.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({root,objects:m.objects,bytes:m.bytes,shards:shards.map(x=>({index:x.index,worker:x.worker,modules:x.modules.length,main:x.modules[0],packageBytes:x.packageBytes}))}));


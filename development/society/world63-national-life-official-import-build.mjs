// Local-only package of #1316 immutable source bytes; never deploy here.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
const [dir,out]=process.argv.slice(2);if(!dir||!out)throw Error('existing model build and new output dir required');
const hash=x=>createHash('sha256').update(x).digest('hex'),manifest=JSON.parse(readFileSync(join(dir,'manifest.json'))),root=manifest.root;
const cat=readFileSync(join(dir,'catalogue.json')),catalogue=JSON.parse(cat);
if(hash(cat)!==root||catalogue.kernelSha!==manifest.kernelSha||catalogue.rows.length!==296)throw Error('source build mismatch');
const files=[{name:'catalogue.json',raw:cat,digest:root},...catalogue.rows.map(r=>({name:'districts/'+r.district+'.json',raw:readFileSync(join(dir,'districts',r.district+'.json')),digest:r.digest}))];
if(files.some(f=>hash(f.raw)!==f.digest))throw Error('source district mismatch');
const modules=[],imports=[],references=[];
mkdirSync(out);for(let start=0;start<files.length;start+=16){
 const list=files.slice(start,start+16),name='life-inputs-'+String(start/16).padStart(2,'0')+'.mjs',key='input'+start;
 const packed=Object.fromEntries(list.map(f=>[f.name,gzipSync(f.raw).toString('base64')]));
 const code='export default '+JSON.stringify(packed)+';\n';writeFileSync(join(out,name),code,{flag:'wx'});
 modules.push({name,sha:hash(code),bytes:Buffer.byteLength(code)});imports.push('import '+key+" from './"+name+"';");references.push(key);
}
const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
const entry=imports.join('\n')+'\n'+
"import {importNationalLifeInput,nationalLifeImportAuthority} from './world63-national-life-official-import.mjs';\n"+
'const source=Object.assign(Object.create(null),'+references.join(',')+');\n'+
'const root='+JSON.stringify(root)+',kernelSha='+JSON.stringify(manifest.kernelSha)+';\n'+
'const read=async file=>{const raw=source[file];if(!raw)throw Error("unknown-model-input");return new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(raw),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())};\n'+
'const active=env=>env?.WORLD63_NATIONAL_LIFE_IMPORT==="owner-approved-original-source-v1"&&env.WORLD63_NATIONAL_LIFE_SOURCE===root&&env.WORLD63_NATIONAL_LIFE_INPUTS?.get&&env.WORLD63_NATIONAL_LIFE_INPUTS?.put;\n'+
'export async function importOnly(env){if(!active(env))return null;return importNationalLifeInput({archive:env.WORLD63_NATIONAL_LIFE_INPUTS,read,root,kernelSha,enabled:()=>Boolean(active(env))},nationalLifeImportAuthority)}\n'+
'export default {fetch(){return Response.json({ok:false,code:"not-found"},{status:404})},async scheduled(_event,env){const r=await importOnly(env);if(r)console.log(JSON.stringify(r))}};\n';
const src=fileURLToPath(new URL('.',import.meta.url)),r=await build({stdin:{contents:entry,sourcefile:'import-owner.mjs',resolveDir:src},bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,write:false,external:modules.map(m=>'./'+m.name)});
const code=r.outputFiles[0].contents;
writeFileSync(join(out,'import-owner.mjs'),code,{flag:'wx'});modules.unshift({name:'import-owner.mjs',sha:hash(code),bytes:code.byteLength});
const handoff={root,kernelSha:manifest.kernelSha,modelOnly:true,objects:files.length,bytes:files.reduce((s,f)=>s+f.raw.length,0),modules,
 objectDigests:files.map(f=>({name:f.name,sha:f.digest,bytes:f.raw.length})),defaultEnabled:false,requiresApprovedBinding:'WORLD63_NATIONAL_LIFE_INPUTS'};
writeFileSync(join(out,'import-manifest.json'),JSON.stringify(handoff,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({root,objects:files.length,bytes:handoff.bytes,modules:modules.length,packageBytes:modules.reduce((s,m)=>s+m.bytes,0),main:modules[0]}));


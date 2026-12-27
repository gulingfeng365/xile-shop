// Use the caller's pinned esbuild installation. Long browser cache tags
// need special treatment only while resolving Worker modules on disk.
import {accessSync,constants,existsSync,mkdtempSync,realpathSync,renameSync,rmSync,statSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const [source,target]=process.argv.slice(2);
const bin=process.env.ESBUILD_BIN;
if(!source||!target||!bin)throw Error('Provide the generated entry, output and ESBUILD_BIN');
accessSync(bin,constants.X_OK);
const lib=process.env.ESBUILD_LIB||resolve(dirname(realpathSync(bin)),'../lib/main.js');
const work=mkdtempSync(join(dirname(target),'.world63-bundle-'));
try{
 const outfile=join(work,'worker.mjs');
 if(process.env.ESBUILD_LIB||existsSync(lib)){
  const {build}=await import(pathToFileURL(lib).href);
  await build({
   entryPoints:[source],bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,outfile,
   define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})},
   plugins:[{name:'site-version-query',setup(b){
    b.onResolve({filter:/^\.\.?\/.*city2d[^/]*\.m?js\?v=/},a=>{
     const i=a.path.indexOf('?');
     // Preserve distinct module identities without probing ?v= as a filename.
     return {path:resolve(a.resolveDir,a.path.slice(0,i)),suffix:a.path.slice(i)};
    });
   }}]
  });
 }else{
  // Standalone CLI installations have no JS plugin API.
  const fallback=fileURLToPath(new URL('./bundle-world63.py',import.meta.url));
  execFileSync('python3',[fallback,source,outfile],{stdio:'inherit'});
 }
 if(!statSync(outfile).size)throw Error('Empty Worker bundle');
 execFileSync(process.execPath,['--check',outfile],{stdio:'inherit'});
 renameSync(outfile,target);
}finally{
 rmSync(work,{recursive:true,force:true});
}

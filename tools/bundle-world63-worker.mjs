// Use the pinned esbuild installation selected by the caller. Browser cache
// keys in the site modules can exceed the filesystem filename limit. They
// must stay in the served JS, but aren't part of the Worker's input paths.
import {existsSync,realpathSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const [source,outfile]=process.argv.slice(2);
const bin=process.env.ESBUILD_BIN;
const lib=process.env.ESBUILD_LIB || (existsSync(bin)&&resolve(dirname(realpathSync(bin)),'../lib/main.js'));
const env=JSON.stringify({env:{CITY_NATIONAL:'1'}});
if(lib&&existsSync(lib)){
 const {build}=await import(pathToFileURL(lib).href);
 await build({
  entryPoints:[source],bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,outfile,
  define:{'globalThis.process':env},
  plugins:[{name:'site-version-query',setup(b){
   b.onResolve({filter:/^\.\.?\/.*city2d[^/]*\.m?js\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}));
  }}]
 });
}else{
 // A standalone executable has no JS plugin interface.
 execFileSync(bin,[source,'--bundle','--platform=browser','--format=esm','--target=es2022','--minify',
  '--define:globalThis.process='+env,'--outfile='+outfile],{stdio:'inherit'});
}

import {siteImports} from './world63-pop-site-imports.mjs';
// Build only the standalone manufacturing runtime, not any formal Worker.
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
export async function compileManufacturingRuntime(){
 const {build}=process.env.XILE_MFG_ESBUILD?await import(process.env.XILE_MFG_ESBUILD):createRequire(import.meta.url)('esbuild');
 const entry=fileURLToPath(new URL('../development/society/world63-pop-manufacturing-gateway.mjs',import.meta.url));
 const b=await build({plugins:[siteImports],entryPoints:[entry],bundle:true,write:false,format:'esm',platform:'browser',minify:true,define:{'globalThis.process':JSON.stringify({env:{CITY_NATIONAL:'1'}})},legalComments:'none'});
 const text=b.outputFiles[0].text,sha256=createHash('sha256').update(text).digest('hex');
 if(!text.includes('/api/world/world63/pop-manufacturing-pilot'))throw Error('missing exact gateway');
 return {text,sha256,bytes:Buffer.byteLength(text)};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const out=process.argv[2];if(!out)throw Error('output path required');const x=await compileManufacturingRuntime();writeFileSync(out,x.text);console.log(JSON.stringify({sha256:x.sha256,bytes:x.bytes,name:'pop-manufacturing-runtime.mjs'}));
}

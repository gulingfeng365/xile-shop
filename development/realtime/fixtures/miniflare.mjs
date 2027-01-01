import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const require=createRequire(import.meta.url);
export function bundle(entry){
 const root=createRequire(process.env.MINIFLARE_PACKAGE);
 const esbuild=root('esbuild');
 return esbuild.buildSync({entryPoints:[fileURLToPath(new URL(entry,import.meta.url))],
  bundle:true,platform:'browser',write:false,format:'esm',target:'es2022'}).outputFiles[0].text;
}
export async function edge(owner,options={}){
 const {Miniflare}=require(process.env.MINIFLARE_PACKAGE);
 const script=bundle('./local-edge.mjs');
 const mf=new Miniflare({modules:true,script,host:'127.0.0.1',port:0,
  compatibilityDate:'2026-06-01',durableObjects:{XLRT_AREAS:'TestArea'},outboundService:()=>new Response(null,{status:403}),
  serviceBindings:{OWNER:owner},bindings:{ISOLATED:'local-only'},...options});
 await mf.ready;
 return {mf,bytes:Buffer.byteLength(script),hash:createHash('sha256').update(script).digest('hex')};
}

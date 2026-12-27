// Reproducible read-only source bundle builder: ESBUILD_LIB points at pinned 0.25.12.
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const source='development/society/world63-npc-bakery-first-shift-runtime.mjs',out=process.argv[2];if(!out||!process.env.ESBUILD_LIB)throw Error('provide output path + ESBUILD_LIB (0.25.12)');
const {build,version}=await import(pathToFileURL(process.env.ESBUILD_LIB).href);if(version!=='0.25.12')throw Error('exact esbuild required');
await build({entryPoints:[source],outfile:out,bundle:true,platform:'browser',format:'esm',target:'es2022',define:{'process.env.CITY_NATIONAL':'"1"'},plugins:[{name:'strip-site-query',setup(b){b.onResolve({filter:/\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}]});
const bytes=await readFile(out),sha=createHash('sha256').update(bytes).digest('hex');if(sha!=='bb5c216e50a03e51562394fac3cef06042008164f39c6a932a2fe6a9e9f0f82e')throw Error('exact bundled auxiliary hash mismatch '+sha);
console.log(JSON.stringify({sha,bytes:bytes.length,version}));

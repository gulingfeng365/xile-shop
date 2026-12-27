import {resolve} from 'node:path';import {readFileSync} from 'node:fs';import {fileURLToPath,pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const esbuild=process.env.ESBUILD_MODULE?await import(pathToFileURL(resolve(process.env.ESBUILD_MODULE)).href):await import('esbuild');
if(!process.argv[2])throw Error('explicit isolated output path required');
const out=resolve(process.argv[2]),source=fileURLToPath(new URL('../development/society/world63-formal-routine-owner-sample-runtime.mjs',import.meta.url));
await esbuild.build({entryPoints:[source],outfile:out,bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,define:{'process.env.CITY_NATIONAL':'"1"'},plugins:[{name:'strip-site-query',setup(b){b.onResolve({filter:/\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}]});
const raw=readFileSync(out);console.log(JSON.stringify({sha256:createHash('sha256').update(raw).digest('hex'),bytes:raw.length,defaultOff:true,sourceOnly:true}));

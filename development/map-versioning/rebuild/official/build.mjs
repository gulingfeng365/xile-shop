import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const home=dirname(fileURLToPath(import.meta.url));
const {build}=createRequire(resolve(process.env.WORKER_BUILD_TOOLS??home,'package.json'))('esbuild');
const dest=process.argv[2];
if(!dest)throw Error('expected output path');
const result=await build({
 entryPoints:[resolve(home,'runtime.mjs')],format:'esm',platform:'browser',target:'es2022',
 bundle:true,charset:'utf8',minify:true,legalComments:'none',write:false,metafile:true,
 treeShaking:true,logLevel:'silent',plugins:[{
  name:'national-static-graph',
  setup(b){
   // Only the browser enters fullscreen. Leave the shared floor geometry
   // intact, without importing the WebGL renderer into a server isolate.
   b.onLoad({filter:/city2d-rebuild-interior3d\.js$/},()=>({
    loader:'js',contents:"export function createRebuildInterior3D(){throw Error('requires browser fullscreen')}"
   }));
   b.onResolve({filter:/^\./},async({path,resolveDir})=>{
    const clean=path.split('?')[0];
    if(!/\.(js|mjs|json)$/.test(clean))return;
    return {path:resolve(resolveDir,clean),sideEffects:false};
   });
   b.onLoad({filter:/city2d-grid\.js$/},({path})=>{
    let contents=readFileSync(path,'utf8');
    const source=/export const national=typeof document===([^;]+);/;
    if(!source.test(contents))throw Error('national grid changed');
    contents=contents.replace(source,'export const national=true;');
    return {contents,loader:'js'};
   });
  }
 }]
}).catch(e=>{console.error(e.errors?.slice(0,4).map(v=>[v.location?.file,v.location?.line,v.text]));throw Error('bundle failed')});
const [output]=result.outputFiles;
const entry=Object.values(result.metafile.outputs)[0];
if(entry.imports.length||entry.exports.sort().join(',')!=='attachNational,nationalCombat'||
 Object.keys(entry.inputs).some(k=>/(^|\/)(preview|scene-host|browser|fixture|test)\./.test(k)))throw Error('unexpected dependencies');
writeFileSync(dest,output.contents);
writeFileSync(dest+'.meta.json',JSON.stringify(entry.inputs));
console.log(JSON.stringify({bytes:output.contents.length,modules:Object.keys(entry.inputs).length,
 sha256:createHash('sha256').update(output.contents).digest('hex')}));

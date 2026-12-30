// Candidate source compile only; never deploy. Keep provider registries external
// to both original owners and install a single real module instance of each.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,dirname,basename} from 'node:path';
const root=resolve(process.argv[2]??'.'),out=resolve(process.argv[3]??'./owner-candidate-build');
const require=createRequire(resolve(process.env.WORKER_BUILD_TOOLS??root,'package.json'));
const {build,version}=require('esbuild');
if(version!=='0.25.12')throw Error('pin existing official esbuild 0.25.12');
const park=resolve(root,'development/map-versioning/rebuild/official/world63-reviewed-park-handoff.mjs');
const water=resolve(root,'development/society/world63-vehicle-water-map.mjs');
const aliases=new Map([[park,'./world63-reviewed-park-handoff.mjs'],[water,'./world63-vehicle-water-map-shared.mjs']]);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const parked=readFileSync(park);
if(digest(parked)!=='eeb1885d6b26540036ba44c00021549d28c08047948cc46538d7446248c52fd0')throw Error('approved parking shared instance differs');
const plugin={name:'reviewed-national-original-owners-single-instance',setup(b){
 b.onLoad({filter:/city2d-rebuild-interior3d\.js$/},()=>({loader:'js',contents:"export function createRebuildInterior3D(){throw Error('requires browser fullscreen')}"}));
 b.onResolve({filter:/^\./},({path,resolveDir,kind})=>{
  const clean=path.split('?')[0];if(!/\.(js|mjs|json)$/.test(clean))return;
  const full=resolve(resolveDir,clean);
  if(kind!=='entry-point'&&aliases.has(full))return {path:aliases.get(full),external:true};
  return {path:full,sideEffects:false};
 });
 b.onLoad({filter:/city2d-grid\.js$/},({path})=>{
  let contents=readFileSync(path,'utf8');const source=/export const national=typeof document===([^;]+);/;
  if(!source.test(contents))throw Error('national grid changed');
  return {contents:contents.replace(source,'export const national=true;'),loader:'js'};
 });
}};
mkdirSync(out,{recursive:true});writeFileSync(resolve(out,'world63-reviewed-park-handoff.mjs'),parked);
const outputs={};
async function compile(name,entry,expected){
 const result=await build({absWorkingDir:root,entryPoints:[resolve(root,entry)],format:'esm',platform:'browser',target:'es2022',bundle:true,charset:'utf8',minify:true,legalComments:'none',write:false,metafile:true,treeShaking:true,logLevel:'silent',plugins:[plugin]});
 const module=result.outputFiles[0],meta=Object.values(result.metafile.outputs)[0],actual=[...new Set(meta.imports.filter(x=>x.external).map(x=>x.path))].sort();
 if(actual.join(',')!==expected.sort().join(','))throw Error(name+' wrong external owner modules '+actual.join(','));
 for(const p of aliases.keys())if(Object.keys(meta.inputs).some(k=>resolve(root,k)===p)&&resolve(root,entry)!==p)throw Error(name+' duplicated provider '+p);
 if(name==='world63-map296-runtime.mjs'&&meta.exports.sort().join(',')!=='attachNational,nationalCombat')throw Error('map exports changed');
 writeFileSync(resolve(out,name),module.contents);
 outputs[name]={sha256:digest(module.contents),bytes:module.contents.length,external:actual,exports:meta.exports,inputs:Object.keys(meta.inputs).length};
}
await compile('world63-vehicle-water-map-shared.mjs','development/society/world63-vehicle-water-map.mjs',[]);
await compile('world63-map296-runtime.mjs','development/map-versioning/rebuild/official/runtime.mjs',[...aliases.values()]);
// Source-owner compile only; not the live Worker entry/full module set.
await compile('world63-society-owner-candidate.mjs','development/society/worker.mjs',[...aliases.values()]);
outputs['world63-reviewed-park-handoff.mjs']={sha256:digest(parked),bytes:parked.length};
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(outputs,null,2));
console.log(JSON.stringify(outputs,null,2));

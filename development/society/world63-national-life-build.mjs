// Produce an ES Worker module and 296 verified district inputs. Generated
// input contains model quotas and geography only, never per-person accounts.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {nationalLayout} from './offline-district-cycle/national-layout.mjs';
import {incomeByDistrict} from './offline-district-cycle/national-savings.mjs';
import {openingRoster,check} from './offline-district-cycle/national-roster.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';
import {textBytes,fingerprint} from './world63-national-life-checkpoint.mjs';
import settlements from '../../design/world/settlements.json' with {type:'json'};

import links from '../../design/world/rural-links.json' with {type:'json'};
import regions from '../../design/world/regions.json' with {type:'json'};
import network from '../../design/world/transport-network.json' with {type:'json'};

export async function prepareNationalInputs(save,kernelSha){
 check(/^[a-f0-9]{64}$/.test(kernelSha),'missing-national-kernel');
 const edges=new Map();
 for(const {id,origin,destination,mode,path} of links){
  if(!edges.has(origin))edges.set(origin,[]);
  edges.get(origin).push({id,origin,destination,mode,path});
 }
 const layout=await nationalLayout(),income=await incomeByDistrict();
 const rows=[],indexes=populationIndexInfo().districts;
 check(layout.length===296&&indexes.length===296,'national-layout');
 for(const [i,d] of layout.entries()){
  const {ordinalFirst,ordinalLast,baselineEmployed,district,city,population}=indexes[i],b=openingRoster(d);
  check(d.district===district&&b.posts===baselineEmployed&&d.population===population&&d.city===city,'opening-identity');
  // Only a road with a local origin can be looked up by the route planner.
  // Preserve the exact link order if an origin has multiple definitions.
  const roads=d.places.flatMap(p=>edges.get(p.id)??[]);
  const bytes=textBytes({d:{...d,roads},income:income.get(district)});
  const digest=await fingerprint(bytes);
  rows.push({district,city,population,ordinalFirst,ordinalLast,digest,settlements:d.places.length,
   units:b.units,employed:b.posts,jobs:b.capacity,households:b.families.length-1});
  await save(district,bytes);
 }
 const catalogue={format:'national-life-source-v2',kernelSha,policy,rows};
 return {catalogue,root:await fingerprint(textBytes(catalogue))};
}

export async function buildNationalLife(out){
 check(out,'CITY_NATIONAL=1 node world63-national-life-build.mjs <new output directory>');
 const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
 const marker='national-life-kernel-digest-placeholder';
 const sources={name:'national-geometry',setup(builder){
  // The owner consumes named imports only. Always resolve a shared module
  // with the same sideEffects flag, whichever importer is visited first.
  // This strips unrelated HTTP handlers, traffic generation and map assets.
  builder.onResolve({filter:/^\.{1,2}\/.*\.m?js(?:\?v=.*)?$/},({path,resolveDir})=>
   ({path:join(resolveDir,path.split('?')[0]),sideEffects:false}));
  // The worker always requires a verified per-district road graph. Keep
  // only the intercity freight graph and hub lookup in the shared bundle.
  builder.onResolve({filter:/\/(rural-links|regions|transport-network)\.json$/},({importer,path})=>{
   if(/national-(worksites|commute|supply)\.mjs$/.test(importer))return {path,namespace:'freight'};
  });
  builder.onLoad({filter:/.*/,namespace:'freight'},({path})=>{
   let value=[];
   if(path.endsWith('/regions.json'))value=regions.filter(r=>r.tier==='district')
    .map(({tier,cityId,serviceHub,id,population})=>({tier,cityId,serviceHub,id,population}));
   if(path.endsWith('/transport-network.json'))value={routes:network.routes.filter(r=>r.mode.endsWith('公路'))
    .map(({mode,origin,destination,id,km})=>({mode,origin,destination,id,km}))};
   return {contents:JSON.stringify(value),loader:'json'};
  });
  // Only the bus timetable needs the complete set of national main stops.
  // All smaller settlements are loaded from the selected district.
  builder.onResolve({filter:/\/settlements\.json$/},({importer,path})=>{
   if(importer.endsWith('national-ridership.mjs'))return {path,namespace:'main-stops'};
  });
  builder.onLoad({filter:/.*/,namespace:'main-stops'},()=>({
   contents:JSON.stringify(settlements.filter(p=>p.kind==='main')),loader:'json'
  }));
 }};
 const output=await build({plugins:[sources],entryPoints:[fileURLToPath(new URL('world63-national-life-service.mjs',import.meta.url))],
  bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,metafile:true,write:false,
  define:{'globalThis.process.env.CITY_NATIONAL':'"1"',__NATIONAL_LIFE_KERNEL__:JSON.stringify(marker)}});
 check(output.outputFiles.length===1&&Object.values(output.metafile.outputs).every(o=>!o.imports.length),'external-import');
 // Bind the generated catalogue to the code as well as policy and
 // geography. Hash the template before filling this single self-reference.
 const template=output.outputFiles[0],kernelSha=await fingerprint(template.contents);
 check(template.text.split(marker).length===2,'missing-code-binding');
 const code=new TextEncoder().encode(template.text.replace(marker,kernelSha));
 const inputs=Object.values(output.metafile.outputs)[0].inputs;
 check(!output.warnings.some(w=>w.id==='ignored-bare-import')&&
  !Object.keys(inputs).some(k=>k.endsWith('/city2d-rail-land.js')),'unexpected-life-dependency');
 // The owner must use the real dual-clock admission and processed-clock
 // contract. Unrelated domains from the shared HTTP entry must tree-shake.
 check(['worker','world63-formal-world-catchup','world-clock-contract'].every(name=>
  Object.entries(inputs).some(([key,v])=>key.endsWith(name+'.mjs')&&v.bytesInOutput>0)),'missing-processed-clock');
 mkdirSync(out);mkdirSync(join(out,'districts'));
 const save=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
 // Only a named internal service binding can invoke the household API.
 // The default export still has no network-facing fetch entry.
 const owner=new TextEncoder().encode(`import {WorkerEntrypoint} from 'cloudflare:workers';
import {readNationalFamily,nationalFamilyAuthority} from './national-life.mjs';
export {default} from './national-life.mjs';
export class NationalLifeHouseholds extends WorkerEntrypoint {
 async readHousehold(query){return readNationalFamily(this.env,query,nationalFamilyAuthority)}
}
`);
 const sha256=await fingerprint(code);
 const {catalogue,root}=await prepareNationalInputs((id,data)=>save('districts/'+id+'.json',data),kernelSha);
 const manifest={root,policy,kernelSha,districts:catalogue.rows.length,bytes:code.length,gzip:gzipSync(code).length,
  sha256,owner:'national-life-owner.mjs',ownerSha256:await fingerprint(owner),formal:false};
 save('catalogue.json',textBytes(catalogue));
 save('national-life.mjs',code);
 save(manifest.owner,owner);
 save('manifest.json',JSON.stringify(manifest,null,2)+'\n');
 return manifest;
}
if(import.meta.main)console.log(JSON.stringify(await buildNationalLife(process.argv[2])));

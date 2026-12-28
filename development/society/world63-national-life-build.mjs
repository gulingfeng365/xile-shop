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

export async function prepareNationalInputs(save){
 const layout=await nationalLayout(),income=await incomeByDistrict();
 const rows=[],indexes=populationIndexInfo().districts;
 check(layout.length===296&&indexes.length===296,'national-layout');
 for(const [i,d] of layout.entries()){
  const {ordinalFirst,ordinalLast,baselineEmployed,district,city,population}=indexes[i],b=openingRoster(d);
  check(d.district===district&&b.posts===baselineEmployed&&d.population===population&&d.city===city,'opening-identity');
  const bytes=textBytes({d,income:income.get(district)});
  const digest=await fingerprint(bytes);
  rows.push({district,city,population,ordinalFirst,ordinalLast,digest,settlements:d.places.length,
   units:b.units,employed:b.posts,jobs:b.capacity,households:b.families.length-1});
  await save(district,bytes);
 }
 const catalogue={format:'national-life-source-v1',policy,rows};
 return {catalogue,root:await fingerprint(textBytes(catalogue))};
}

export async function buildNationalLife(out){
 check(out,'CITY_NATIONAL=1 node world63-national-life-build.mjs <new output directory>');
 const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
 const sources={name:'national-geometry',setup(builder){
  builder.onResolve({filter:/^\.{1,2}\/.*\.m?js\?v=/},({path,resolveDir})=>({path:join(resolveDir,path.split('?')[0])}));
  // Only the bus timetable needs the complete set of national main stops.
  // All smaller settlements are loaded from the selected district.
  builder.onResolve({filter:/\/settlements\.json$/},({importer,path})=>{
   if(importer.endsWith('national-ridership.mjs'))return {path,namespace:'main-stops'};
  });
  builder.onLoad({filter:/.*/,namespace:'main-stops'},()=>({
   contents:JSON.stringify(settlements.filter(p=>p.kind==='main')),loader:'json'
  }));
 }};
 const output=await build({plugins:[sources],entryPoints:[fileURLToPath(new URL('world63-national-life-host.mjs',import.meta.url))],
  bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,metafile:true,write:false,
  define:{'globalThis.process.env.CITY_NATIONAL':'"1"'}});
 check(output.outputFiles.length===1&&Object.values(output.metafile.outputs).every(o=>!o.imports.length),'external-import');
 const code=output.outputFiles[0].contents;
 mkdirSync(out);mkdirSync(join(out,'districts'));
 const save=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
 const {catalogue,root}=await prepareNationalInputs((id,data)=>save('districts/'+id+'.json',data));
 const manifest={root,policy,districts:catalogue.rows.length,bytes:code.length,gzip:gzipSync(code).length,
  sha256:await fingerprint(code),formal:false};
 save('catalogue.json',textBytes(catalogue));
 save('national-life.mjs',code);
 save('manifest.json',JSON.stringify(manifest,null,2)+'\n');
 return manifest;
}
if(import.meta.main)console.log(JSON.stringify(await buildNationalLife(process.argv[2])));

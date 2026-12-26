// Local preparation only. Produces SQL and one Worker module, never deploys.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {prepareNationalD1Seed,bootstrapPermit,nationalPilot,epoch} from './world63-pop-national-d1.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),dir=process.argv[2];
if(!dir)throw Error('explicit output directory required');
mkdirSync(dir,{recursive:true});
const seed=prepareNationalD1Seed(bootstrapPermit),sql=v=>"'"+String(v).replaceAll("'","''")+"'",parts=[];
const schema=readFileSync(join(root,'development/society/world63-pop-national-d1.sql'),'utf8');
parts.push(schema);
parts.push('INSERT INTO nb_meta VALUES(1,'+sql(nationalPilot)+','+sql(epoch)+',0,0,0,296,'+sql(JSON.stringify(seed.manifest))+');');
for(const [idx,x] of seed.shards.entries()){
 const g=x.state.career.groups[0],body=JSON.stringify(x.state),chunks=[];
 for(let i=0;i<body.length;i+=12000){let end=Math.min(i+12000,body.length);if(end<body.length&&/[\uD800-\uDBFF]/.test(body[end-1]))end--;chunks.push(body.slice(i,end));i=end-12000}
 // Each complete JSON row must satisfy CHECK json_valid(state). Build a
 // staging JSON string (serialized chunks array) then use JSON string concat
 // into one final row. Separate SQL statements are safely under 100KB.
 const staging=chunks.map((c,j)=>'INSERT INTO nb_seed_chunk VALUES('+idx+','+j+','+sql(c)+');');
 if(idx===0)parts.push('CREATE TABLE nb_seed_chunk(idx INTEGER NOT NULL,n INTEGER NOT NULL,body TEXT NOT NULL,PRIMARY KEY(idx,n));');
 parts.push(...staging,'INSERT INTO nb_district SELECT '+idx+','+x.city+','+sql(x.districtId)+',0,0,group_concat(body,\'\'),'+sql(JSON.stringify({population:g.population,counts:g.counts,cohorts:x.state.career.cohorts.length}))+' FROM (SELECT body FROM nb_seed_chunk WHERE idx='+idx+' ORDER BY n);','DELETE FROM nb_seed_chunk WHERE idx='+idx+';');
}
parts.push('DROP TABLE nb_seed_chunk;','UPDATE nb_meta SET ready=1 WHERE (SELECT count(*) FROM nb_district)=296 AND (SELECT sum(json_extract(summary,\'$.population\')) FROM nb_district)=25000000;');
const data=parts.join('\n');writeFileSync(join(dir,'national-pop-seed.sql'),data);
const esbuild=process.env.ESBUILD_PACKAGE?await import(pathToFileURL(process.env.ESBUILD_PACKAGE).href):await import('esbuild');
const entry=join(root,'development/society/world63-pop-national-gateway.mjs');
const bundle=await esbuild.build({entryPoints:[entry],format:'esm',bundle:true,platform:'browser',write:false,plugins:[{name:'exact-national-grid',setup(b){b.onLoad({filter:/city2d-grid\.js$/},e=>{
 const x=readFileSync(e.path,'utf8'),anchor="export const national=typeof document==='undefined'\n ?globalThis.process?.env?.CITY_NATIONAL==='1':document.documentElement.dataset.nation==='63';";
 if(x.split(anchor).length!==2)throw Error('exact grid anchor mismatch');return {contents:x.replace(anchor,'export const national=true;'),loader:'js',resolveDir:dirname(e.path)};
})}}]});
const packed=bundle.outputFiles[0].text;writeFileSync(join(dir,'pop-national-runtime.mjs'),packed);
const sha=v=>createHash('sha256').update(v).digest('hex');
console.log(JSON.stringify({sqlBytes:Buffer.byteLength(data),runtimeBytes:Buffer.byteLength(packed),seedSHA:sha(data),runtimeSHA:sha(packed),manifest:seed.manifest},null,2));

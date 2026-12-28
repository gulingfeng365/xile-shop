// Build a compact, independent packed adapter from the already tested G07
// schema/whitelist and original 12 state shards. No production/remote action.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {cities} from '../site/city2d-jobs.js';
const root=fileURLToPath(new URL('../',import.meta.url)),read=p=>readFileSync(resolve(root,p),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const adapterPath='development/society/world63-g07-public-geometry-read.mjs';
export async function buildPackedPublicGeometry(esbuild){
 if(esbuild.version!=='0.25.12')throw Error('use exact esbuild 0.25.12');
 const source=read(adapterPath);
 if(sha(source)!=='10485e13ce08119ab85951c1565d2b1897a86ebe09cdf282f7e3b4f4ead1fbad')throw Error('source adapter pin changed');
 const cut=(a,b)=>{if(source.split(a).length!==2||source.split(b).length!==2)throw Error('source fragment not unique');const i=source.indexOf(a),j=source.indexOf(b);if(j<=i)throw Error('fragment order');return source.slice(i,j);};
 // Reuse the exact schema, archive row whitelist, copying and packet format
 // of the tested source adapter. Only the map verification and lazy input
 // transport differ; actual packed spatial owner functions are injected.
 const rowRules=cut('const natural=','function compileArchive(');
 const qRule=cut('const snapshotValid=','// Re-read the exact original spatial owner.');
 const copyAndPacket=cut('function copyRow(','export function readPublicFacilityGeometryCatalog(');
 const dir='site/city2d-g07-public-assets/',index=JSON.parse(read(dir+'index.json')),states={},ids=new Set(),doors=new Set(),cityCounts=Array(63).fill(0),byState={};let floors=0,counters=0,stairs=0;
 if(index.version!=='world63-public-facilities-map-v1'||index.geometry!=='XL-GEO-1.0-rc1'||index.shards.length!==12||cities.length!==63)throw Error('archive definition');
 for(const {state,path,count} of index.shards){
  const raw=read(dir+path),rows=JSON.parse(raw);if(Object.hasOwn(states,state)||path!==state.toLowerCase()+'.json'||rows.length!==count)throw Error('archive shard');
  for(const row of rows){
   if(cities[row.city]?.parentId!==state||cities[row.city]?.id!==row.cityId||ids.has(row.id)||doors.has(row.door.join('/')))throw Error('archive identity');
   ids.add(row.id);doors.add(row.door.join('/'));cityCounts[row.city]++;floors+=row.floors.length;counters+=row.floors.filter(f=>f.counterRouteVerified).length;stairs+=row.floors.filter(f=>f.stairRouteVerified).length;
  }
  states[state]={count,bytes:Buffer.byteLength(raw),sha:sha(raw),gzip:gzipSync(raw).toString('base64')};byState[state]=cities.filter(x=>x.parentId===state).map(x=>x.id);
 }
 if(ids.size!==1387||floors!==4035||counters!==4035||stairs!==2648||cityCounts.some(n=>n<1||n>64))throw Error('archive totals');
 const cityMap=cities.map(c=>({id:c.id,parentId:c.parentId}));
 const runtime=`import {findFootPath} from './site/city2d-journey-guide.js';
 const publicFacilityGeometryDefinition='world63-public-facility-geometry-city-v1',publicCatalogVersion='world63-public-facilities-map-v1',geo='XL-GEO-1.0-rc1',source='existing-world63-map';
 const cities=${JSON.stringify(cityMap)},cityCounts=${JSON.stringify(cityCounts)},shards=${JSON.stringify(states)};
 ${rowRules}
 ${qRule}
 ${copyAndPacket}
 let cached=null,pending=null;
 async function loadState(state){
  if(cached?.state===state)return cached.rows;
  if(pending?.state===state)return pending.read;
  const record=shards[state];if(!record)return null;
  const read=(async()=>{try{
   const bytes=Uint8Array.from(atob(record.gzip),c=>c.charCodeAt(0));
   const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   if(raw.byteLength!==record.bytes)return null;
   const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('');
   if(h!==record.sha)return null;
   const rows=JSON.parse(new TextDecoder().decode(raw));if(!Array.isArray(rows)||rows.length!==record.count)return null;
   const ids=new Set(),doorKeys=new Set(),count={};
   for(const r of rows){if(!rowValid(r)||r.stateId!==state||ids.has(r.id)||doorKeys.has(r.door.join('/')))return null;ids.add(r.id);doorKeys.add(r.door.join('/'));count[r.city]=(count[r.city]??0)+1}
   for(let i=0;i<cities.length;i++)if(cities[i].parentId===state&&count[i]!==cityCounts[i])return null;
   return rows;
  }catch{return null}})();
  const job=pending={state,read};const rows=await read;if(pending===job){pending=null;if(rows)cached={state,rows}}return rows;
 }
 // Exact empty-room branch of the original pilotScenePath/workplaceRoute:
 // bounded source pathfinder only proposes turns. Every <=2-unit sweep is
 // rechecked against the actual current packed owner's blocker. No occupancy,
 // staff, motion authority, street routing or action is inferred here.
 function insideRoute(collision,room,start,end,blocker){
  if(!point(start)||!point(end)||Math.hypot(start[0]-end[0],start[1]-end[1])>8000)return false;
  const passable=(x,y)=>!blocker(room,x,y,collision,true);
  if(!passable(...start)||!passable(...end))return false;
  const edgePassable=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let i=0;i<=n;i++)if(!passable(x+(u-x)*i/n,y+(v-y)*i/n))return false;return true};
  const middle=edgePassable(...start,...end)?[]:(findFootPath(start,end,{width:840,cell:8,maxNodes:24000,passable,edgePassable,costAt:null})??[]);
  const pts=[start,...middle,end].filter((p,i,l)=>!i||Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1])>1e-6);
  if(pts.length>768||pts.slice(1).some((p,i)=>!edgePassable(...pts[i],...p)))return false;
  let distance=0;for(let i=1;i<pts.length;i++)distance+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  return distance<=12000;
 }
 function revalidate(map,row,bindings){
  try{
   const resolved=bindings.resolve(map,row.id);if(!resolved?.lot||resolved.city!==row.city)return null;
   const collision={...map,venues:{get:key=>key===row.id?resolved.lot:map.venues?.get(key)}};
   for(const f of row.floors){
    const space=bindings.workplaceSpace(map,row.id,f.floor);
    if(!space||space.city!==row.city||space.name!==row.name||space.room!==f.room||space.top!==row.floors.length||
     space.entrance?.facing!==row.facing||!samePoint(space.entrance.position,row.door)||!samePoint(space.entrance.approach,row.approach)||
     space.stations.filter(s=>s.roles.length>0).length!==f.workstations||space.stations.filter(s=>s.kind==='visitor').length!==f.visitorPositions)return null;
    const service=space.stations.find(s=>s.id===space.room+'/service');
    if(!service||!insideRoute(collision,space.room,space.landing,service.position,bindings.blocker)||(space.stairs?insideRoute(collision,space.room,space.landing,space.stairs,bindings.blocker):null)!==f.stairRouteVerified)return null;
   }
   return copyRow(row);
  }catch{return null}
 }
 export async function readPackedPublicFacilityGeometryCatalog(map,q,bindings){
  if(!snapshotValid(q)||typeof map?.at!=='function'||typeof bindings?.resolve!=='function'||typeof bindings?.workplaceSpace!=='function'||typeof bindings?.blocker!=='function')return null;
  const archive=await loadState(cities[q.city].parentId);if(!archive)return null;
  const rows=archive.filter(r=>r.city===q.city),valid=rows.map(row=>revalidate(map,row,bindings)).filter(Boolean);
  return packet(q,valid,rows.length-valid.length);
 }`;
 const result=await esbuild.build({stdin:{contents:runtime,resolveDir:root,sourcefile:'g07-packed-geometry-catalog.mjs',loader:'js'},bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,write:false,logLevel:'silent'});
 const artifact=result.outputFiles[0].text;
 return {artifact,proof:{sourceAdapterSha:sha(source),artifactSha:sha(artifact),rawBytes:Buffer.byteLength(artifact),gzipBytes:gzipSync(artifact).length,states:Object.fromEntries(Object.entries(states).map(([k,v])=>[k,{count:v.count,bytes:v.bytes,sha:v.sha,gzipEncoded:v.gzip.length}])),archiveCities:63,archiveFacilities:ids.size,archiveFloors:floors,counters,stairs,loadsOnlyOneState:true,sourceAdapterByteFragmentsReused:true}};
}

// Test-only owner process for exact A catalogue. Builds original source once,
// drops expensive map generation state before serving A's actual district API.
// No production routes, credentials, files or source writes.
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {createServer} from 'node:http';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {districtSites} from '../../site/city2d-development.js';
import {actualApproach} from './xl-choice-01-preview-server.mjs';
export async function createOriginalAOwner({retainMap=false}={}){
 const root=process.env.XL_MAP_A_DIRECTORY;if(!root)throw Error('Exact A candidate combined directory required');
 const load=file=>import(pathToFileURL(path.resolve(root,file)).href);
 const {createMapManifest}=await load('xl-map-02-a-manifest.mjs');
 const {createPublicMapRegistry}=await load('xl-map-02-a-public-registry.mjs');
 const {readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects}=await load('xl-map-02-a-registry-sources.mjs');
 const {createDevelopmentMapObjectResolver}=await load('xl-map-02-a-objects.mjs');
 const {createPublicRegistryHttpHandler}=await load('xl-map-02-a-registry-http.mjs');
 const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
 const sourceRevision='df9f7d64ef055fa51ee71226381734b749f8b79e';
 let manifest=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision:sourceRevision});
 const pin={world:manifest.world,revision:sourceRevision,manifestDigest:manifest.manifestDigest};
 let map=expand(region(simulate(0)),0,()=>{}),resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const plan=actualApproach(map);
 let cat=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision}).catalogue,adaptDevelopmentObjects(districtSites.map(s=>resolver.resolveMapObject({...pin,id:s.id})),{sourceCommit:sourceRevision,sourceRevision})];
 // Same isolated one-unit hypothetical original development-site edit used
 // for the previous benchmark. Never modify the actual original source.
 if(process.env.XL_CHOICE_BENCH_UNEDITED!=='1'){const edit=cat[2].records.find(r=>r.districtIds.length===1);edit.geometry.coordinates[0]+=1}
 const registry=createPublicMapRegistry({manifest,catalogues:cat,verifyCatalogue:c=>cat.includes(c)});
 const kept=retainMap?{map,manifest,cat,resolver}:null;
 map=null;manifest=null;cat=null;resolver=null;
 const stats={httpRequests:0,authorizations:0};
 const handler=createPublicRegistryHttpHandler(registry,{authorize:async request=>{stats.authorizations++;return request.headers.get('authorization')==='Bearer isolated-A-owner-reader'}});
 const server=createServer(async(req,res)=>{
  stats.httpRequests++;
  try{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(r.body?Buffer.from(await r.arrayBuffer()):undefined)}
  catch{res.writeHead(500);res.end()}
 });
 return {registry,plan,kept,stats,server};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const owner=await createOriginalAOwner();
 // Map, resolver and original catalogue inputs are now unreachable from
 // fixture request server. Explicit GC for repeatable isolated benchmark.
 global.gc?.();await new Promise(r=>owner.server.listen(0,'127.0.0.1',r));
 process.send?.({type:'ready',url:'http://127.0.0.1:'+owner.server.address().port,pin:owner.registry.pin(),summary:owner.registry.summary(owner.registry.pin()),plan:owner.plan,memory:process.memoryUsage(),maxRssKiB:process.resourceUsage().maxRSS});
 process.on('message',async m=>{
  if(m==='stats')process.send?.({type:'stats',stats:owner.stats,memory:process.memoryUsage(),maxRssKiB:process.resourceUsage().maxRSS});
  if(m==='stop'){await new Promise(r=>owner.server.close(r));process.exit(0)}
 });
}

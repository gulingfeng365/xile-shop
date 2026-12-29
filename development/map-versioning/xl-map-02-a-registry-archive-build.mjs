// Original national R850 public source directory build: no C/D owner private
// material, no synthetic listings. Exact source baseline for G throughput
// comparisons. Separate opt-in owner integrations may inject additional
// original public catalogues through exportPublicRegistryArchive itself.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {districtSites} from '../../site/city2d-development.js';
import {createMapManifest} from './xl-map-02-a-manifest.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
import {exportPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
const read=name=>JSON.parse(fs.readFileSync(new URL('../../design/world/'+name,import.meta.url)));
export function buildSourcePublicRegistry(){
 const revision='df9f7d64ef055fa51ee71226381734b749f8b79e';
 const manifest=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision});
 const map=expand(region(simulate(0)),0,()=>{});
 const pin={world:manifest.world,revision,manifestDigest:manifest.manifestDigest};
 const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:revision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
 const catalogues=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision:revision}).catalogue,
  adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceRevision:revision,sourceCommit:revision})];
 const registry=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)});
 return {registry,manifest,catalogues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3)throw Error('Usage: node xl-map-02-a-registry-archive-build.mjs /tmp/xl-map-02-a-registry-*');
 const {registry}=buildSourcePublicRegistry(),receipt=exportPublicRegistryArchive({directory:process.argv[2],registry});
 console.log(JSON.stringify({...receipt,pin:registry.pin(),rss:process.memoryUsage().rss}));
}

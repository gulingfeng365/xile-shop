// Exact original V7 planar railway projection source-only candidate repair.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {gunzipSync} from 'node:zlib';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,strongRailSource,railProjectionProof,factoryCurrent,sharedOriginal,pendingOwnerProof]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!pendingOwnerProof)throw Error('exact original source and all proof paths required');
const src=readFileSync(new URL('../development/map-versioning/rebuild/shared-industry-rail-projection-repair.mjs',import.meta.url),'utf8'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const {repairInnerRailProjectionGroups}=await import('data:text/javascript;base64,'+Buffer.from(src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const pending=JSON.parse(readFileSync(pendingOwnerProof)),ds=new Set(pending.filter(v=>v.inner).map(v=>v.d));
const factoryCurrentBytes=readFileSync(factoryCurrent),sharedCurrentBytes=readFileSync(sharedOriginal),project=b=>JSON.parse(gunzipSync(Buffer.from(JSON.parse(b).compressedReservations,'base64'))).filter(v=>ds.has(v[0]));
const r=await repairInnerRailProjectionGroups({sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8'),strongRailSourceText:readFileSync(strongRailSource,'utf8'),railProofBytes:readFileSync(railProjectionProof),factoryCurrentBytes,sharedCurrentBytes,factoryAffectedProjection:project(factoryCurrentBytes),sharedAffectedProjection:project(sharedCurrentBytes),pendingOwners:pending});
console.log(JSON.stringify(r));

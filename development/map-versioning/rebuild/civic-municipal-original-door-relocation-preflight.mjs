// Only static original/candidate source bytes, no game runtime.
// Candidate catalogue JSON maps district ID to local file path. Exact native
// current candidate bytes are checked against the original inventory.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {deriveCivicOriginalSitePreservation,reviewMovedCivicOrigins} from './civic-municipal-original-door-relocation-review.mjs';
const [mode,parentRoot,sourceRoot,civicPath,inventoryPath,cataloguePath,preservationPath]=process.argv.slice(2);
if(!['preservation','moved'].includes(mode)||!parentRoot||!sourceRoot||!civicPath||!inventoryPath||!cataloguePath||(mode==='moved'&&!preservationPath))throw Error('usage: CITY_NATIONAL=1 node this-file [preservation|moved] parentRoot sourceRoot civicProofRaw inventoryRaw nativeCandidateCatalogueJSON [preservationRaw]');
const readPath=p=>p.endsWith('.b64')?gunzipSync(Buffer.from(readFileSync(p,'utf8'),'base64')):readFileSync(p),catalogue=JSON.parse(readFileSync(cataloguePath,'utf8')),readCandidate=r=>readPath(catalogue[r.district]),args={parentRoot,sourceRoot,civicRaw:readPath(civicPath),inventoryRaw:readPath(inventoryPath),readCandidate};
const result=mode==='preservation'?deriveCivicOriginalSitePreservation(args):reviewMovedCivicOrigins({...args,preservationRaw:readPath(preservationPath)});console.log(JSON.stringify(result));

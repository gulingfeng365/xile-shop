// Pure source and artifact review, no game runtime or production write.
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {restoreOriginalCityHosts} from '../development/map-versioning/rebuild/restore-original-city-station-hosts.mjs';
const [sourceRoot,parentRoot,supplementRoot,blockersPath,impactSourcePath,fivePath,firstSixPath,nextTwoPath,lastPath,mode='proof',district]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!lastPath||!['proof','inventory','district-gzip','review-gzip'].includes(mode))throw Error('exact source roots and source proof paths required');
const result=await restoreOriginalCityHosts({sourceRoot,parentRoot,supplementRoot,blockersBytes:readFileSync(blockersPath),impactSourceText:readFileSync(impactSourcePath,'utf8'),annexInputs:{five:readFileSync(fivePath),firstSix:readFileSync(firstSixPath),nextTwo:readFileSync(nextTwoPath),last:readFileSync(lastPath)}});
if(mode==='proof')console.log(JSON.stringify(result.proof));
else if(mode==='inventory')console.log(JSON.stringify(result.inventory));
else{
 const found=result.districts.find(d=>d.district===district);if(!found)throw Error('district outside exact original seven-host scope');
 console.log((mode==='district-gzip'?found.packed:gzipSync(Buffer.from(JSON.stringify(found.proof)+'\n'),{level:9})).toString('base64'));
}

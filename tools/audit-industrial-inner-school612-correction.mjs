// Source-only correction of two later school collisions in new industrial candidates.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,strongRailSource,projectionFile]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!projectionFile)throw Error('exact source inputs required');
const raw=readFileSync(projectionFile);if(createHash('sha256').update(raw).digest('hex')!=='2c999b52346e321eca736fd7c7f6992a7940214b5d2a283ad518cc8d62815c4c')throw Error('exact two-object projection raw differs');
const src=readFileSync(new URL('../development/map-versioning/rebuild/industrial-inner-school612-correction.mjs',import.meta.url),'utf8'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const {repairTwoNewIndustrialReplacementSchoolContacts}=await import('data:text/javascript;base64,'+Buffer.from(src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
console.log(JSON.stringify(await repairTwoNewIndustrialReplacementSchoolContacts({sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8'),strongRailSourceText:readFileSync(strongRailSource,'utf8'),projection:JSON.parse(raw)})));

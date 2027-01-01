// Static original factory parcel measurements, never runs the game.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [sourceRoot,parentRoot,mode='summary',priorFull,sharedFull,schoolCorrection]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!parentRoot||!['summary','full','intersect'].includes(mode))throw Error('exact signed source and mode required');
const src=readFileSync(new URL('../development/map-versioning/rebuild/factory-original-parcel-loading.mjs',import.meta.url),'utf8'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const {inspectOriginalFactoryPartialLoading,classifyOriginalPartialLoading}=await import('data:text/javascript;base64,'+Buffer.from(src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64')),sha=x=>createHash('sha256').update(x).digest('hex');
const r=inspectOriginalFactoryPartialLoading({sourceRoot,parentRoot});
if(mode==='full')console.log(JSON.stringify(r));
else if(mode==='intersect')console.log(JSON.stringify(classifyOriginalPartialLoading(r,JSON.parse(readFileSync(priorFull)),JSON.parse(readFileSync(sharedFull)),JSON.parse(readFileSync(schoolCorrection)))));
else console.log(JSON.stringify({fullSHA:sha(JSON.stringify(r)),districts:r.districts.map(d=>({district:d.district,sourceDigest:d.sourceDigest,count:d.rows.length,loading12m:d.rows.filter(v=>v.loading12m).length,loading8m:d.rows.filter(v=>v.loading8m).length,turn16m:d.rows.filter(v=>v.turn16m).length,sha256:sha(JSON.stringify(d)),partial:d.rows.filter(v=>v.loading12m).map(v=>({factoryId:v.factoryId,rect:v.loading12m}))}))}));

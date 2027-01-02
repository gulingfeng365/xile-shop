// Exact original legacy identity correction; reads source and existing reports only.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,strongRailSource,legacyAudit,factoryCurrent,sharedCurrent,freightCurrent]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!freightCurrent)throw Error('exact original source and all current proof paths required');
const sha=x=>createHash('sha256').update(x).digest('hex'),src=readFileSync(new URL('../development/map-versioning/rebuild/legacy-factory-serial-continuation.mjs',import.meta.url),'utf8'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const {inspectLegacyFactorySerialContinuations}=await import('data:text/javascript;base64,'+Buffer.from(src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const a=readFileSync(legacyAudit),f=readFileSync(factoryCurrent),s=readFileSync(sharedCurrent),r=readFileSync(freightCurrent);
if(sha(f)!=='b649d1e24ece72f54396da14a344bced029099dd2736c5444eb9cbd2af658460'||sha(s)!=='fff846708f097f9d31de8a435dd2a7018957830d5bf4ca0c419071a204354291'||sha(r)!=='07e3a56145e819ea562119006a82b7037df3bd7feaffeb1bd47d45964752c6f3')throw Error('exact current report bytes differ');
const ds=new Set(JSON.parse(a).rows.map(v=>v.district)),unpack=b=>JSON.parse(gunzipSync(Buffer.from(JSON.parse(b).compressedReservations,'base64'))).filter(v=>ds.has(v[0]));
const currentAffectedProjection={factory:unpack(f),shared:unpack(s),freight:JSON.parse(r).plans.map(v=>[v.district,v.best.q]).filter(v=>ds.has(v[0]))};
const result=await inspectLegacyFactorySerialContinuations({sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8'),strongRailSourceText:readFileSync(strongRailSource,'utf8'),legacyAuditBytes:a,currentAffectedProjection});console.log(JSON.stringify(result));

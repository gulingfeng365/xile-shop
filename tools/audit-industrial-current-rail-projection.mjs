// Exact current industrial projection audit; no game runtime.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
const [sourceRoot,parentRoot,airportSource,strongRailSource,factoryCurrent,freightCurrent]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!freightCurrent)throw Error('exact original/current source paths required');
const sha=x=>createHash('sha256').update(x).digest('hex'),f=readFileSync(factoryCurrent),r=readFileSync(freightCurrent);
if(sha(f)!=='ccb4cea7a89f849ed5e3e0dcd49fc17bff5180f9ca33e774b829cbb391eeec0a'||sha(r)!=='07e3a56145e819ea562119006a82b7037df3bd7feaffeb1bd47d45964752c6f3')throw Error('exact current candidate raw bytes differ');
const source=readFileSync(new URL('../development/map-versioning/rebuild/industrial-current-rail-projection-audit.mjs',import.meta.url),'utf8'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const {inspectCurrentIndustrialRailProjection}=await import('data:text/javascript;base64,'+Buffer.from(source.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const result=await inspectCurrentIndustrialRailProjection({sourceRoot,parentRoot,airportSourceText:readFileSync(airportSource,'utf8'),strongRailSourceText:readFileSync(strongRailSource,'utf8'),factoryProjection:JSON.parse(gunzipSync(Buffer.from(JSON.parse(f).compressedReservations,'base64'))),freightProjection:JSON.parse(r).plans.map(v=>({district:v.district,terminalId:v.terminalId,q:v.best.q,actualCandidateEnvelope:v.best.geometry.reservedEnvelope}))});console.log(JSON.stringify(result));

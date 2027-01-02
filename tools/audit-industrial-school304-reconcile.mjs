// Source-only exact school304 priority correction. No game or data writes.
import {readFileSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,strongRailSource,factoryV1Source,freightV2Report]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!freightV2Report)throw Error('exact original source and proof paths required');
const sha=x=>createHash('sha256').update(x).digest('hex'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const imp=async s=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const factory=readFileSync(factoryV1Source,'utf8'),freight=readFileSync(freightV2Report);if(sha(factory)!=='5897d7cf961cede1729c1ef85ce6ac2e9557a7fbb06468e60ee72a66e41e6d02'||sha(freight)!=='6ee5b9b699d609195929e065039747733549d061a3a79ae7bb340354ff4d23ad')throw Error('exact current source/report raw differs');
const {inspectFactoryAnnexes}=await imp(factory),{reconcileIndustrySchool304Reservations,applySchool304FreightCorrection}=await imp(readFileSync(new URL('../development/map-versioning/rebuild/industrial-annex-school304-reconcile.mjs',import.meta.url),'utf8'));
const args={sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8')},prior=await inspectFactoryAnnexes({...args,districtIds:["YD-JH-05-D01","YD-XL2-03-D01","YD-YJ-03-D01"]}),old=JSON.parse(freight);
const correction=await reconcileIndustrySchool304Reservations({...args,strongRailSourceText:readFileSync(strongRailSource,'utf8'),previousFactoryDistricts:prior.districts,previousFreightResult:old});console.log(JSON.stringify({correction,currentFreight:applySchool304FreightCorrection(old,correction)}));

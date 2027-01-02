// Exact source-only original school-pressure correction; no game runtime.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,factoryV1Source,freightV1Report]=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!freightV1Report)throw Error('exact source roots and source/report paths required');
const sha=x=>createHash('sha256').update(x).digest('hex'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const imp=async s=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const factory=readFileSync(factoryV1Source,'utf8'),freight=readFileSync(freightV1Report);
if(sha(factory)!=='5897d7cf961cede1729c1ef85ce6ac2e9557a7fbb06468e60ee72a66e41e6d02'||sha(freight)!=='5c898b49cd528c16bd7ddb966e566cce28fbbadd034cbe658bb9a2e9e7422749')throw Error('original source/report raw bytes differ');
const {inspectFactoryAnnexes}=await imp(factory),{reconcileIndustrySchoolReservations,applyFreightSchoolPriorityCorrection}=await imp(readFileSync(new URL('../development/map-versioning/rebuild/industrial-annex-school-reconcile.mjs',import.meta.url),'utf8'));
const args={sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8')};
const previous=await inspectFactoryAnnexes({...args,districtIds:["YD-CG-05-D04","YD-CG-06-D03","YD-FY-05-D03","YD-FY-05-D04","YD-HT-06-D01","YD-JC-05-D04","YD-JH-05-D02","YD-SY-05-D01","YD-XL2-05-D03","YD-YJ-03-D04","YD-YJ-04-D03","YD-YJ-05-D01","YD-YL-05-D01","YD-YL-05-D02"]});
const prior=JSON.parse(freight),result=await reconcileIndustrySchoolReservations({...args,previousFactoryDistricts:previous.districts,previousFreightResult:prior});
const current=applyFreightSchoolPriorityCorrection(prior,result);
console.log(JSON.stringify({correction:result,currentFreight:current}));

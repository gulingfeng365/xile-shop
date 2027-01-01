// Source-only exact prior original and correction evidence replay.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,factoryV1Source,railRepairReport,schoolCorrectionReport,mode='summary']=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!schoolCorrectionReport||!['summary','full'].includes(mode))throw Error('exact original source and all correction reports required');
const sha=x=>createHash('sha256').update(x).digest('hex'),base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/x.mjs')).href;
const imp=async s=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href))).toString('base64'));
const factory=readFileSync(factoryV1Source,'utf8'),rail=readFileSync(railRepairReport),school=readFileSync(schoolCorrectionReport);
if(sha(factory)!=='5897d7cf961cede1729c1ef85ce6ac2e9557a7fbb06468e60ee72a66e41e6d02'||sha(rail)!=='bc6614e5942f8ddc3d4acc0417e71ead6edbc8d4305ab0b1d83d77b1e20126aa'||sha(school)!=='c6157f889b216eda4e9a133d1330075ff0ef76d007934b77e2868d35337c2c1d')throw Error('exact source/correction raw bytes differ');
const {inspectFactoryAnnexes}=await imp(factory),{inspectSharedIndustryAnnexes,verifyLaterStationReservation}=await imp(readFileSync(new URL('../development/map-versioning/rebuild/shared-industry-annex-preflight.mjs',import.meta.url),'utf8'));
const args={sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8')},previous=await inspectFactoryAnnexes(args);
const result=await inspectSharedIndustryAnnexes({...args,previousFullResult:previous,railRepair:JSON.parse(rail),schoolCorrection:JSON.parse(school)});
verifyLaterStationReservation(result);
if(mode==='full')console.log(JSON.stringify(result));
else {
 const rows=result.districts.map(d=>({district:d.district,sourceDigest:d.sourceDigest,groupCount:d.groups.length,memberCount:d.groups.reduce((n,v)=>n+v.members.length,0),unresolved:d.unresolved.length,examined:d.examined,sha256:sha(JSON.stringify(d)),groupQ:d.groups.map(v=>v.q),single:d.groups.filter(v=>v.members.length===1).length,memberMax:Math.max(0,...d.groups.flatMap(v=>v.members.map(w=>w.straightLineM)))}));
 const compact=gzipSync(JSON.stringify(rows.map(r=>[r.district,r.groupQ]))).toString('base64');
 console.log(JSON.stringify({hashFull:sha(JSON.stringify(result)),rows:rows.map(({groupQ,...r})=>r),compressedReservations:compact,scope:result.scope,priorDedicated:result.priorDedicated,priorUnresolved:result.priorUnresolved,priorJoint:result.priorJoint}));
}

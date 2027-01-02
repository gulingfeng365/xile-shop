// Read-only static artifact; no game runtime.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const [sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSource,mode='summary']=process.argv.slice(2);
if(process.env.CITY_NATIONAL!=='1'||!airportSource||!['summary','full','repair'].includes(mode))throw Error('exact source roots and reports required');
const src=readFileSync(new URL('../development/map-versioning/rebuild/factory-annex-local-preflight.mjs',import.meta.url),'utf8');
const base=pathToFileURL(join(resolve(sourceRoot),'development/map-versioning/rebuild/factory-annex-local-preflight.mjs')).href;
const shifted=src.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,base).href));
const {inspectFactoryAnnexes,repairFactoryAnnexRailCampusConflict}=await import('data:text/javascript;base64,'+Buffer.from(shifted).toString('base64'));
const args={sourceRoot,parentRoot,supplementRoot,schoolReport,jointReport,airportSourceText:readFileSync(airportSource,'utf8')};
const result=await inspectFactoryAnnexes({...args,...(mode==='repair'?{districtIds:['YD-XL2-01-D01']}:{})});
if(mode==='repair'){
 const r=await repairFactoryAnnexRailCampusConflict({...args,previousDistrict:result.districts[0]});
 const {district,...metadata}=r;
 console.log(JSON.stringify({...metadata,selectedQ:district.plans.filter(v=>v.annex).map(v=>v.annex.q),priorPlanCount:district.plans.length}));
} else if(mode==='full')console.log(JSON.stringify(result));
else {
 const sha=x=>createHash('sha256').update(x).digest('hex');
 const rows=result.districts.map(d=>({district:d.district,sourceDigest:d.sourceDigest,planCount:d.plans.length,sourcePreserved:d.sourcePreserved,examined:d.examined,found:d.plans.filter(v=>v.annex).length,joint:d.plans.filter(v=>v.state==='existing-joint-institution-candidate-review').length,unresolved:d.plans.filter(v=>v.state==='bounded-local-radius-unresolved').length,sha256:sha(JSON.stringify(d)),selectedQ:d.plans.filter(v=>v.annex).map(v=>v.annex.q)}));
 const hashFull=sha(JSON.stringify(result)),compact=gzipSync(JSON.stringify(rows.map(r=>[r.district,r.selectedQ]))).toString('base64');
 console.log(JSON.stringify({hashFull,rows:rows.map(({selectedQ,...r})=>r),compressedReservations:compact,scope:result.scope,fullSourceTargets:result.fullSourceTargets}));
}

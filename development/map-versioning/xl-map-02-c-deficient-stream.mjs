// Explicit isolated filesystem archive: only public candidate evidence, no formal writes.
import {mkdirSync,writeFileSync,readFileSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {createDeficientApprovalQueueDistrict,createDeficientApprovalQueueManifest,readDeficientApprovalQueuePage} from './xl-map-02-c-deficient-approval-queue.mjs';
import {readDeficientAlternativeDistrictPage} from './xl-map-02-c-deficient-alternatives.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const idValid=x=>typeof x==='string'&&/^YD-[A-Z0-9-]+$/.test(x);
const scope='public-original-deficit-alternative-summary-v1';
export function createDeficientStream(directory,sourcePins,expectedDistrictIds){
 const dir=resolve(directory),root=realpathSync(tmpdir());
 if(!dir.startsWith(root+'/')||realpathSync(resolve(dir,'..'))!==root||!Array.isArray(expectedDistrictIds)||!expectedDistrictIds.length||new Set(expectedDistrictIds).size!==expectedDistrictIds.length||!expectedDistrictIds.every(idValid))throw Error('isolated temporary directory and district list required');
 mkdirSync(dir,{mode:0o700});const summaries=[];let sealed=false;
 const put=(name,data)=>writeFileSync(join(dir,name),JSON.stringify(data),{flag:'wx',mode:0o600});
 return {
 append(d){if(sealed||d.district!==expectedDistrictIds[summaries.length])throw Error('unexpected district order');const queue=createDeficientApprovalQueueDistrict(d);put(d.district+'.json',{district:d,queue});summaries.push({district:d.district,districtDigest:d.districtDigest,queueDigest:queue.queueDigest,counts:queue.counts,reportCounts:d.counts,rowCount:d.rows.length});},
 finish(){if(sealed||summaries.length!==expectedDistrictIds.length)throw Error('district archive incomplete');const manifest=createDeficientApprovalQueueManifest(summaries,sourcePins),body={scope,sourcePins,districts:summaries,queueManifest:manifest};const out={...body,digest:hash(body)};put('manifest.json',out);sealed=true;return out;}
 };
}
export function openDeficientStream(directory,expectedDigest){
 const dir=resolve(directory),manifest=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8')), {digest,...body}=manifest;
 if(digest!==expectedDigest||hash(body)!==digest||body.scope!==scope||!Array.isArray(body.districts)||new Set(body.districts.map(d=>d.district)).size!==body.districts.length||!body.districts.every(d=>idValid(d.district))||hash(createDeficientApprovalQueueManifest(body.districts,body.sourcePins))!==hash(body.queueManifest))throw Error('archive manifest pin mismatch');
 function read(id){const ref=body.districts.find(d=>d.district===id);if(!ref)return null;const path=join(dir,id+'.json');if(!lstatSync(path).isFile())throw Error('invalid district archive');
 const {district:d,queue:q}=JSON.parse(readFileSync(path,'utf8'));if(d.district!==id||d.districtDigest!==ref.districtDigest||q.queueDigest!==ref.queueDigest||hash([d.counts,d.rows])!==d.districtDigest||hash(createDeficientApprovalQueueDistrict(d))!==hash(q)||hash(d.counts)!==hash(ref.reportCounts)||d.rows.length!==ref.rowCount)throw Error('district archive pin mismatch');return {district:d,queue:q};}
 return {
 readReport(id,query){const x=read(id);return x?readDeficientAlternativeDistrictPage({scope,districts:[x.district]},id,query):null;},
 readQueue(id,query){const x=read(id);return x?readDeficientApprovalQueuePage({manifest:body.queueManifest,districts:[x.queue]},id,query):null;}
 };
}

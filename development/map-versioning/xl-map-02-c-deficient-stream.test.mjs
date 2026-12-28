import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createDeficientStream,openDeficientStream} from './xl-map-02-c-deficient-stream.mjs';
import {createDeficientApprovalQueue} from './xl-map-02-c-deficient-approval-queue.mjs';
test('exact existing real national report shards match previous queue and fail tamper',t=>{
 const source=process.env.XL_MAP_C_STREAM_SOURCE;if(!source){t.skip('explicit preexisting actual national report');return;}
 const report=JSON.parse(readFileSync(source,'utf8')),queue=createDeficientApprovalQueue(report,report.sourcePins);
 const dir=mkdtempSync(join(tmpdir(),'c-def-stream-'));rmSync(dir,{recursive:true});t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const stream=createDeficientStream(dir,report.sourcePins,report.districts.map(d=>d.district));
 assert.throws(()=>stream.finish(),/incomplete/);for(const d of report.districts)stream.append(d);
 const out=stream.finish();assert.deepEqual(out.queueManifest,queue.manifest);const reader=openDeficientStream(dir,out.digest);
 let rows=0;for(const d of out.districts){const p=reader.readReport(d.district,{expectedDigest:d.districtDigest,limit:200});assert.equal(p.total,d.rowCount);rows+=p.total;assert.equal(reader.readQueue(d.district,{manifestDigest:out.queueManifest.manifestDigest,queueDigest:d.queueDigest,limit:200}).total,p.total);}
 assert.equal(rows,10549);assert.throws(()=>openDeficientStream(dir,'bad'));const path=join(dir,out.districts[0].district+'.json'),x=JSON.parse(readFileSync(path));x.district.counts.sourceBuildings++;writeFileSync(path,JSON.stringify(x));assert.throws(()=>reader.readReport(out.districts[0].district,{expectedDigest:out.districts[0].districtDigest}),/pin mismatch/);
 console.log({districts:296,rows,queueDigest:out.queueManifest.manifestDigest,streamDigest:out.digest});
});

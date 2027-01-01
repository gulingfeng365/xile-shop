import {computeEconomicLaneCandidate,verifyEconomicLaneCandidate,economicLaneAuthority as L} from './development/society/current-food-pool/economic-lane-candidate.mjs';
import * as roster from './roster.mjs';
import economic from './economic.bin';import phase from './phase.bin';import fixture from './fixture.json';
export default{async fetch(request){
 if(new URL(request.url).pathname!=='/isolated-lane-test')return new Response('isolated fixture only',{status:404});
 const t=Date.now(),{record,row,entry,from,through,phaseSequence,phaseParentDigest,phaseDigest,expected}=fixture;
 const c=await computeEconomicLaneCandidate({record,descriptor:new Uint8Array(economic),phaseDescriptor:new Uint8Array(phase),row,entry,roster,from,through,phaseSequence,phaseParentDigest,phaseDigest,verifySource:async r=>r.sha===record.sha&&r.phaseSha===record.phaseSha},L);
 const verified=await verifyEconomicLaneCandidate(c,{district:row.district,openingSha:entry.sha,phaseDigest,from,through,first:record.first,count:record.count,sourceSha:record.sha});
 if(!verified||c.digest!==expected.digest||JSON.stringify(c.meta.counts)!==JSON.stringify(expected.counts)||c.meta.wageEvents!==expected.wageEvents||c.meta.shoppingEvents!==expected.shoppingEvents||c.meta.workedPersonMs!==expected.workedPersonMs)throw Error('exact native/Workerd lane mismatch');
 return Response.json({modelOnly:true,formalWrites:0,actualWages:null,actualSales:null,district:row.district,population:record.count,digest:c.digest,counts:c.meta.counts,wageEvents:c.meta.wageEvents,shoppingEvents:c.meta.shoppingEvents,workedPersonMs:c.meta.workedPersonMs,elapsedWallMs:Date.now()-t})
}};
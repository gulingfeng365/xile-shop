import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {xl5HistoricalMobilityDay1 as read} from './world63-national-life-mobility-historical-day1.mjs';
import {lifeNamespace,lifeCalendar,selectLifeReport} from './world63-national-life-report.mjs';
import {validLifeProgress,validLifeClosure,lifeMetrics,publicLifeHash} from './world63-national-life-closure.mjs';
const fixture=process.env.WORLD63_MOBILITY_DAY1_FIXTURE;
const digest=b=>createHash('sha256').update(b).digest('hex'),parse=b=>JSON.parse(new TextDecoder().decode(b)),encode=v=>new TextEncoder().encode(JSON.stringify(v));
test('actual original sealed day1 source retained; historical after advance is explicit and fails closed', {skip:!fixture},async()=>{
 const idx=new Map(JSON.parse(fs.readFileSync(fixture+'/day1-index.json','utf8'))),file=h=>new Uint8Array(fs.readFileSync(fixture+'/day1/'+h));
 const [pk,pi]=[...idx].find(([k])=>k.endsWith('/progress')),p=parse(file(pi.etag));
 const query={root:p.root,epochId:p.epochId,epochAt:p.epochAt,worldVersion:p.worldVersion,worldMs:p.processedWorldMs,day:1};
 const scope={root:p.root,epochId:p.epochId,epochAt:p.epochAt,worldVersion:p.worldVersion,processedWorldMs:p.processedWorldMs};
 let reads=[],allowed=true,pointer=p,head=scope,corruptReport=false,changed=false;
 const obj=(bytes,hash=digest(bytes))=>({size:bytes.length,customMetadata:{digest:hash},arrayBuffer:async()=>bytes.buffer});
 const archive={get:async k=>{
   reads.push(k);if(k===pk){const current=encode(pointer);if(changed&&reads.filter(x=>x===pk).length>1){return obj(encode({...pointer,day:pointer.day+1,offset:0}))}return obj(current)}
   const entry=idx.get(k);assert.ok(entry,'unexpected source read '+k);
   const bytes=file(entry.etag);if(corruptReport&&k.endsWith('/reports/1'))bytes[0]^=1;
   return obj(bytes,entry.customMetadata.digest);
 }};
 const owners={active:()=>allowed,archive,readHead:async()=>head,namespace:lifeNamespace,calendar:lifeCalendar,validProgress:validLifeProgress,selectReport:selectLifeReport,validClosure:validLifeClosure,metrics:lifeMetrics,publicHash:publicLifeHash,digest,parse};
 const req=async(q=query)=>{reads=[];return read({},q,owners)};
 const a=await req();assert(a);assert.equal(a.scenarioVehicles,7475851);assert.equal(a.scenarioCarLegs,607396);assert.equal(a.latestSealedDay,1);assert.equal(a.sourceDay,1);assert.equal(a.actualRegisteredVehicles,null);assert.equal(a.formalDebit,0);assert.equal(a.authorizesMovement,false);assert(!Object.hasOwn(a,'districts'));assert.equal(a.byIncome.length,6);
 assert.equal(reads.length,4);assert(!reads.some(k=>/\/1\/[^/]+$/.test(k)&&!k.endsWith('/complete')));
 assert.equal(await req({...query,day:2}),null);assert.equal(reads.length,0);assert.equal(await req({...query,household:'test'}),null);
 assert.equal(await req({...query,epochAt:query.epochAt+1}),null);assert.equal(await req({...query,worldVersion:query.worldVersion+1}),null);
 corruptReport=true;assert.equal(await req(),null);corruptReport=false;
 allowed=false;assert.equal(await req(),null);allowed=true;
 pointer={...p,closedHash:'a'.repeat(64)};assert.equal(await req(),null);
 const laterProduction=process.env.WORLD63_MOBILITY_ACTUAL_ADVANCED_FIXTURE;
 if(laterProduction){
   pointer=parse(new Uint8Array(fs.readFileSync(laterProduction+'/progress')));
   assert.equal(pointer.day,3);assert.equal(pointer.closedHash,'3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820');
   assert.equal(digest(fs.readFileSync(laterProduction+'/complete2')),pointer.closedHash);
   const latestReport=Buffer.concat([0,1,2,3].map(i=>fs.readFileSync(laterProduction+'/report2.'+String(i).padStart(3,'0'))));
   assert.equal(digest(latestReport),pointer.reportHash);
 }else pointer={...p,day:3,offset:0,closedHash:'a'.repeat(64),reportHash:'b'.repeat(64)};
 const later=await req();assert(later);assert.equal(later.sourceDay,1);assert.equal(later.latestSealedDay,2);assert.equal(later.historical,true);assert.equal(later.scenarioVehicles,a.scenarioVehicles);
 changed=true;assert.equal(await req(),null);changed=false;
 head={...scope,processedWorldMs:scope.processedWorldMs+1};assert.equal(await req(),null);
 console.log(JSON.stringify({actualOriginalDay1:true,sourceSeal:a.sourceSeal,sourceReportHash:a.sourceReportHash,overlayDigest:a.overlayDigest,scenarioVehicles:a.scenarioVehicles,scenarioCarLegs:a.scenarioCarLegs,sourceReads:4,formalDebit:0,historicalAdvancedPointerTest:true,actualAdvancedProductionPointer:Boolean(laterProduction)}));
});
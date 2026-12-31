import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {lifeNamespace,lifeCalendar,lifeMetrics} from './world63-national-life-report.mjs';
import {publicLifeHash,validLifeClosure} from './world63-national-life-closure.mjs';
import {readModelEconomicFrame,modelEconomicArchiveAuthority} from './world63-economy-model-source.mjs';
// Same small deterministic synthetic report construction as the original
// world63-national-life-report.test; never used as runtime data.
const unit=86400000,epochAt=1700000000000,root='b'.repeat(64);
const hash=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
const share=(n,d)=>Math.floor(n*d.ordinalLast/25000000)-Math.floor(n*(d.ordinalFirst-1)/25000000);
const start=lifeCalendar(epochAt,epochAt).start;
const scope={epochId:'national-initial-world.formal.v2',epochAt,worldVersion:7,root,processedWorldMs:start+unit*3+1};
const rows=populationIndexInfo().districts.map(d=>{
 const {district,population,baselineEmployed:e}=d,minor=share(5823567,d),retired=share(2761857,d);
 return {...Object.fromEntries(lifeMetrics.map(k=>[k,0])),district,population,households:share(13227834,d),minor,retired,
  employed:e,employedNow:e,worked:e,paidShifts:e,portions:2*population-minor,earned:e*12,commuteLegs:2*e,jobseekers:population-e-minor-retired,privateId:'never-release'};
});
const totals=Object.fromEntries(lifeMetrics.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));
const all={...totals,formal:false,complete:true,day:3,cities:63,districts:296,settlements:18138,units:768678,jobs:12678963,
 workingAge:16414576,fedPeople:totals.population,cash:totals.earned,businessCash:0,inventory:0,pantry:0,
 productionTax:0,residentReturn:0,sent:0,received:0,freightPaid:0,freightEarned:0,openingCash:0,
 openingBusiness:totals.earned,walkOnly:totals.worked,busLegs:0};
const closed={root,day:3,periodIncome:totals.earned*3,lastMonth:null,plan:'d'.repeat(64),publicHash:await publicLifeHash(totals,rows),totals:all,
 audit:{day:3,verifiedBefore:true,verifiedReturnOrder:true,counts:{...all,people:totals.population,employed:totals.employedNow}},
 entries:rows.map((r,i)=>({district:r.district,hash:hash(r.district),streetHash:hash('street/'+r.district),settlements:61+Number(i<82)})),nextTransfers:[]};
assert.equal(validLifeClosure(closed,{root,day:3}),true);
const report={...scope,modelOnly:true,day:3,through:start+3*unit,closedHash:hash(closed),rows,totals};
const progress={...scope,day:4,offset:0,clockRevision:2,closedHash:report.closedHash,reportHash:hash(report)};
const prefix=lifeNamespace(scope,root),reads=[];
const archive={async get(key){
 reads.push(key);
 const object=key===prefix+'reports/3'?report:key===prefix+'national-life/'+root+'/3/complete'?closed:null;
 if(!object)return null;const bytes=new TextEncoder().encode(JSON.stringify(object));
 return {size:bytes.byteLength,arrayBuffer:()=>bytes.buffer,customMetadata:{digest:hash(object)}};
}};
const a=await readModelEconomicFrame(archive,scope,progress,()=>true,modelEconomicArchiveAuthority);
assert.equal(a.rows.length,296);assert.equal(a.totals.population,25000000);assert.equal(a.rows[0].privateId,undefined);
assert.equal(a.actualAssignment,false);assert.equal(reads.length,2);
assert.equal(await readModelEconomicFrame(archive,scope,progress,()=>false,modelEconomicArchiveAuthority),null);
assert.equal(await readModelEconomicFrame(archive,scope,progress,()=>true,Symbol('bad')),null);
assert.equal(reads.length,2);
report.rows[0].earned++;
assert.equal(await readModelEconomicFrame(archive,scope,progress,()=>true,modelEconomicArchiveAuthority),null);
console.log('PASS: original #1316 closure validators, two aggregate archive reads, permission, digest mismatch, no private row fields');

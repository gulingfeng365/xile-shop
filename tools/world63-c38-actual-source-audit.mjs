// Reproduce read-only exact C38/World63 evidence. Requires authorized local copies of
// the precise private Worker catalog module and current formal range projection.
// No source export, credential, database write or identity list is produced.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {populationBaselineV1} from '../development/society/world63-pop-generated-baseline-v1.mjs';
import {buildC38Allocation,allocationResolver,findC38OrdinalByPn} from '../development/society/world63-c38-compact-allocation.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex'),worldMs=1799643629042;
const path=process.env.C38_CATALOG_FILE,rangeFile=process.env.WORLD63_FORMAL_RANGES;
assert.ok(path&&rangeFile,'authorized exact catalog and range metadata required');
assert.equal(hash(readFileSync(path)),'1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65');
const src=await import(pathToFileURL(path).href),rows=JSON.parse(readFileSync(rangeFile,'utf8'));
assert.equal(src.pins.manifestDigest,'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e');assert.equal(src.pins.total,25000000);
assert.equal(rows.length,296);assert.ok(rows.every(x=>x.plan_hash==='12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116'&&x.epoch_id==='national-initial-world.formal.v2'&&x.epoch_at===1802479753842));const ranges=new Map(rows.map(x=>[x.origin_district,JSON.parse(x.ranges_json)]));let at=1;const districts=populationBaselineV1.map(([id,city,pop])=>{let d={originDistrict:id,city,ordinalFirst:at,ordinalLast:at+pop-1,ranges:ranges.get(id)};at+=pop;return d});assert.equal(hash(JSON.stringify(districts)),'1c1873b80cec0e934974e302f41a791e9c64b2c4605d0c8762e89d91f02a0d9f');
const plan=buildC38Allocation({districts,readHousehold:o=>src.read(o,worldMs).profile.householdIndex}),map=allocationResolver(plan,districts);assert.equal(hash(JSON.stringify(plan)),'59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280');
let tested=0,maxSteps=0;for(const g of plan.groups)for(const [a,b] of g.sourceRanges)for(const o of new Set([a,b,Math.floor((a+b)/2)])){const x=map.fromSource(o);assert.deepEqual(map.fromFormal(x.formalOrdinal),x);const v=src.read(o,worldMs),q=findC38OrdinalByPn(v.uid,src.read,worldMs);assert.equal(q.ordinal,o);maxSteps=Math.max(q.steps,maxSteps);tested++}assert.equal(tested,3207);assert.ok(maxSteps<=25);
const selected=[];for(const g of plan.groups.filter(x=>x.admitted))for(const [a,b]of g.sourceRanges)selected.push([a,b,g.originDistrict]);selected.sort((a,b)=>a[0]-b[0]);let persons=0,previousIndex=-1,prevHouse=null,prevDistrict=null,households=0,members=0,adult=0,employed=0,ageMin=Infinity,ageMax=0;
const ages={'0-5':0,'6-11':0,'12-14':0,'15-17':0,'18-22':0,'23-59':0,'60+':0},education={},occupations={},oldDistrict=Array(8).fill(0),householdSizes={},byDistrict={};
for(const [a,b,d] of selected)for(let p=a;p<=b;p+=50000){let seen=0,n=Math.min(50000,b-p+1);for(const x of src.range(p,n,worldMs)){const q=x.profile;assert.equal(x.ordinal,p+seen++);assert.ok(q.sourceIndex>previousIndex);assert.equal(q.cid,'PN'+String(q.sourceIndex+1).padStart(9,'0'));assert.equal(q.cid,x.uid);
 if(q.householdIndex!==prevHouse){if(members)householdSizes[members]=(householdSizes[members]||0)+1;members=0;households++}else assert.equal(prevDistrict,d);
 members++;persons++;previousIndex=q.sourceIndex;prevHouse=q.householdIndex;prevDistrict=d;adult+=q.adult?1:0;employed+=q.employmentBaseline===true?1:0;ageMin=Math.min(ageMin,q.age);ageMax=Math.max(ageMax,q.age);oldDistrict[q.district]++;ages[q.age<=5?'0-5':q.age<=11?'6-11':q.age<=14?'12-14':q.age<=17?'15-17':q.age<=22?'18-22':q.age<=59?'23-59':'60+']++;education[q.education]=(education[q.education]||0)+1;occupations[q.occupation]=(occupations[q.occupation]||0)+1;byDistrict[d]=(byDistrict[d]||0)+1}
 assert.equal(seen,n)}if(members)householdSizes[members]=(householdSizes[members]||0)+1;
assert.equal(persons,600000);for(const d of districts)assert.equal(byDistrict[d.originDistrict],d.ranges.reduce((s,[a,b])=>s+b-a+1,0));assert.equal(households,317487);assert.equal(adult,460429);
console.log(JSON.stringify({persons,households,householdSizes,adult,employed,ageMin,ageMax,ages,education,occupations,oldDistrict,tested,maxSteps,fullDomainPopulation:25000000,splitFamilies:0,independentActualDistricts:296},null,2));

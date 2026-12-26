// This parser holds verified private game source exclusively in process
// memory. No original source or identifier output; profile construction is
// bypassed ONLY at its two verified read/range projection anchors, retaining
// exact original household, eligibility and ordinal algorithms.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {aggregateApprovedHousing} from './aggregate-approved-housing.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),[catalog,selection,baseline,output]=process.argv.slice(2);
if(!catalog||!selection||!baseline||!output)throw Error('catalog, selection, exact 600k reference and output needed');
const sourceHash='1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65',allocationHash='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',cutoffWorldMs=1799643629042;
const raw=readFileSync(catalog,'utf8');
if(sha(raw)!==sourceHash||raw.split('const profile=at(i,worldMs)').length!==3)throw Error('exact approved C38 source anchors required');
const privateSource=raw.replaceAll('const profile=at(i,worldMs)','const profile=Object.freeze({householdIndex:household(i),cid:null})');
const {read,range,pins}=await import('data:text/javascript;base64,'+Buffer.from(privateSource).toString('base64'));
const actual=await import(pathToFileURL(resolve(catalog)));
if(pins.schema!=='c38-census-1'||pins.total!==25000000||pins.liveState!==false||pins.officialVoting!==false)throw Error('source scope');
const plan=JSON.parse(readFileSync(selection,'utf8'));
if(sha(JSON.stringify(plan))!==allocationHash)throw Error('this exact baseline verification expects the original 600k selection');
const groups=plan.groups.filter(g=>g.admitted).map(g=>({district:g.originDistrict,ranges:g.sourceRanges}));
for(const g of groups)for(const q of g.ranges){for(const k of new Set([q[0],q[1],Math.floor((q[0]+q[1])/2)])){if(actual.read(k,cutoffWorldMs).profile.householdIndex!==read(k,cutoffWorldMs).profile.householdIndex)throw Error('minimized source sampled mismatch')}}
const start=performance.now(),result=aggregateApprovedHousing(groups,{total:pins.total,expectedPeople:600000,expectedSelectionSha:sha(JSON.stringify(groups)),sourceHash,cutoffWorldMs,readHousehold:o=>read(o,cutoffWorldMs).profile.householdIndex,iterateHouseholds:function*(first,count){for(let i=0;i<count;i+=pins.shardSize)for(const r of range(first+i,Math.min(count-i,pins.shardSize),cutoffWorldMs))yield {ordinal:r.ordinal,householdIndex:r.profile.householdIndex}}});
const reference=JSON.parse(readFileSync(baseline,'utf8'));
if(JSON.stringify(reference.districts)!==JSON.stringify(result.districts)||reference.people!==result.people||reference.households!==result.households)throw Error('full 600k aggregate mismatch');
const stats={people:result.people,households:result.households,bySize:result.bySize,districts:result.districts.length,full600kExactHistoricalAggregateMatch:true,elapsedMs:Math.round(performance.now()-start),sourceHash,allocationHash,sourceHouseholdsAreHistorical:true,addedPopulation:0,writes:0};
writeFileSync(output,JSON.stringify(stats));console.log(JSON.stringify(stats));

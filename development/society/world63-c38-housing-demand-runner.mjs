// Owner supplies private local catalog path; only district counts are output.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {aggregateC38FirstBatchHousing} from './world63-c38-housing-demand-aggregate.mjs';
const [catalogPath,allocationPath,output]=process.argv.slice(2);
if(!catalogPath||!allocationPath||!output)throw Error('catalog, allocation and aggregate output paths required');
const hash=x=>createHash('sha256').update(x).digest('hex');
const sourceHash='1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65',allocationHash='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',cutoffWorldMs=1799643629042;
if(hash(readFileSync(catalogPath))!==sourceHash)throw Error('verified source hash mismatch');
const {read,range,pins}=await import(pathToFileURL(resolve(catalogPath)));
if(pins.schema!=='c38-census-1'||pins.total!==25000000||pins.liveState!==false||pins.officialVoting!==false)throw Error('unexpected catalog scope');
const minimize=r=>{if(r.worldMs!==cutoffWorldMs||r.total!==25000000||r.schema!=='c38-census-1'||!Number.isSafeInteger(r.ordinal)||!Number.isSafeInteger(r.profile?.householdIndex))throw Error('source scope mismatch');return {ordinal:r.ordinal,householdIndex:r.profile.householdIndex}};
const plan=JSON.parse(readFileSync(allocationPath,'utf8'));
const result=aggregateC38FirstBatchHousing(plan,{readHousehold:o=>minimize(read(o,cutoffWorldMs)).householdIndex,iterateHouseholds:function*(first,count){for(let n=0;n<count;n+=pins.shardSize)for(const r of range(first+n,Math.min(count-n,pins.shardSize),cutoffWorldMs))yield minimize(r)},sourceHash,allocationHash,cutoffWorldMs});
if(result.people!==600000||result.writes!==0)throw Error('aggregation conservation');
writeFileSync(output,JSON.stringify(result,null,2));console.log(JSON.stringify({people:result.people,households:result.households,bySize:result.bySize,districts:result.districts.length,sourceHash,allocationHash,sourceHouseholdsAreHistorical:true,addedPopulation:0,writes:0}));

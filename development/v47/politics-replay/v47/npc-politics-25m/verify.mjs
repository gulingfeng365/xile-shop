import {freeze,aggregate,sealBlock,isolatedCompare,rule} from '../civic-frozen/manifest.mjs';
import {certifiedPreview} from '../referendum-rules/rules.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const out=process.env.OUT||'results',bytes=f=>readFileSync(out+'/'+f),read=f=>JSON.parse(bytes(f+'.json')),lines=f=>bytes(f+'.txt').toString().trim().split('\n');
const sha=x=>createHash('sha256').update(x).digest('hex');
const run=read('run'),c=read('audit500'),blocks=read('blocks'),districts=read('districts'),stations=read('stations'),audit=lines('audit500');
const frozen=read('frozen'),receipts=read('receipts'),ranges=read('source-ranges'),spec=read('input-spec'),timing=read('timing');
const manifest=read('manifest'),approved=JSON.parse(readFileSync('../referendum-rules/next-approved.json'));
const {equal:eq,deepEqual:deep}=assert;
eq(approved.ruleVersion,rule.version);eq(approved.mode,'combined-majority');eq(approved.weight.eligiblePlayer,1);eq(approved.weight.eligiblePoliticalNpc,1);
eq(frozen.profileDigest,sha(JSON.stringify(spec.profile)));eq(frozen.policyDigest,sha(JSON.stringify(spec.policy)));
eq(run.stamp,sha(JSON.stringify(manifest.cfg)));eq(frozen.scope,'isolated');deep(freeze(frozen),frozen);
eq(run.visited,c.visited);eq(run.distinct,c.political);eq(run.distinct,25_000_000);eq(run.duplicates,0);
eq(run.distinct,frozen.npcSize);eq(frozen.chunkSize,50_000);eq(run.stamp,manifest.stamp);
eq(timing.runner,sha(readFileSync('partition.mjs')));eq(manifest.cfg.source.runner,sha(readFileSync('census.mjs')));
eq(sha(readFileSync('../civic-frozen/manifest.mjs')),timing.manifestModule);
deep(audit.filter(r=>r[0]!=='P'),lines('audit'));
let cursor=0,chain=run.stamp;
const rows=k=>audit.filter(r=>r.startsWith(k+' ')).map(line=>line.split(' '));
const groups=[['B',blocks],['D',districts],['S',stations]];
function cells(xs){
 const [underage,abstain,invalid,yes,no]=xs.map(Number),valid=yes+no,cast=valid+invalid,registered=cast+abstain,political=registered+underage;
 return {political,underage,deceased:0,registered,abstain,cast,invalid,valid,yes,no};
}
for(const [k,expected] of groups){
 const r=rows(k);eq(r.length,expected.length);
 const totals={};
 r.forEach((x,i)=>{
   const rec=expected[i],q=cells(x.slice(3,8));
   deep(q,rec.stats||rec);
   for(const [f,n] of Object.entries(q))totals[f]=(totals[f]||0)+n;
   if(k!=='S')eq(x[8],rec.sha256);
   if(k==='B'){
     eq(Number(x[1]),cursor+1);eq(rec.lo,cursor+1);cursor=Number(x[2]);eq(cursor,rec.hi);
     chain=sha(chain+'|'+rec.lo+'|'+rec.hi+'|'+x[8]);eq(chain,rec.chain);
   }else{eq(Number(x[1]),i);eq(Number(x[2]),i)}
 });
 deep(totals,run.total);
}
eq(cursor,run.visited);eq(chain,run.chain);
const political=rows('P');eq(political.length,500);eq(receipts.length,500);eq(ranges.length,500);
let from=0,lastPolitical=0;const ids=new Set();
for(const [i,x] of political.entries()){
 const [ord,first,end,lo,hi,firstPN]=x.slice(1,7).map(Number),t=cells(x.slice(7,12));
 eq(ord,i);eq(lo,from);eq(first,lastPolitical);eq(end-first,t.political);eq(t.political,50000);
 assert(firstPN>lo&&firstPN<=hi);from=hi;lastPolitical=end;
 deep(ranges[i],{ordinal:i,first,lastExclusive:end,sourceFirstIndex:lo,sourceLastIndexExclusive:hi,firstMemberPN:firstPN,lastMemberPN:hi});
 const row=receipts[i];eq(row.ordinal,i);eq(row.first,first);eq(row.lastExclusive,end);eq(row.eligibilityRoot,x[12]);eq(row.ballotRoot,x[13]);
 deep(row.counts,{yes:t.yes,no:t.no,invalid:t.invalid,registered:t.registered,valid:t.valid,cast:t.cast,blank:0,notCast:t.abstain});
 ids.add(row.runKey);deep(sealBlock(frozen,row),row);
}
eq(from,run.visited);eq(lastPolitical,run.distinct);eq(ids.size,500);
const result=aggregate(frozen,receipts);deep(result,read('aggregate'));eq(result.status,'audited-isolated-shards');
const reversed=[...receipts].reverse();deep(aggregate(frozen,[...reversed,...receipts.slice(0,50)]),result);
eq(aggregate(frozen,reversed.slice(1)).status,'incomplete');
const one=receipts[0],tamper={...one,eligibilityRoot:'0'.repeat(64)};
assert.throws(()=>aggregate(frozen,[tamper,...receipts.slice(1)]));
assert.throws(()=>aggregate(frozen,[...receipts,sealBlock(frozen,tamper)]));
assert.throws(()=>sealBlock(frozen,{...one,lastExclusive:50001}));
assert.throws(()=>sealBlock(frozen,{...one,officialAgentCount:1}));
assert.throws(()=>isolatedCompare(result,{kind:'real-players'}));
const delta=result.counts.yes-result.counts.no;
const fake=(yes,no,invalid=0,blank=0,notCast=0)=>({kind:'synthetic-players',yes,no,invalid,blank,registered:yes+no+invalid+blank+notCast,notCast});
const demos=[];
for(const [key,h] of [['empty',fake(0,0)],['tie',fake(Math.max(0,-delta),Math.max(0,delta))],['oneYes',fake(Math.max(0,-delta)+1,Math.max(0,delta),42,33,151)],['oneNo',fake(Math.max(0,-delta),Math.max(0,delta)+1,55,51,10)]]){
 const calc=isolatedCompare(result,h),allYes=BigInt(calc.n.yes)+BigInt(h.yes),allValid=allYes+BigInt(h.no)+BigInt(calc.n.no);
 const test=certifiedPreview({publication:{ruleVersion:rule.version,closed:true,rollFrozen:true,audit:true,mode:'combined-majority',quorum:{chambers:['combined'],basisPoints:0}},player:h,npc:result.counts});
 const expected=2n*allYes>allValid?'pass':'does-not-pass';
 eq(calc.official,false);eq(calc.demonstrationResult,expected);eq(test.outcome,expected);eq(test.combined.yes,Number(allYes));eq(test.combined.valid,Number(allValid));
 demos.push({key,...calc});
}
const z={registered:101,yes:0,no:0,blank:12,invalid:17,notCast:72};
eq(isolatedCompare({...result,counts:z},fake(0,0)).demonstrationResult,null);
assert.throws(()=>isolatedCompare(result,{...fake(1,0),registered:0}));
const sorted=timing.steps.map(s=>s.cpuMs).sort((a,b)=>a-b);
const report={scope:'isolated-only',official:false,method:'complete second implementation in C and OpenSSL, compared to native JS CIV38',realPlayers:0,
 visited:from,uniquePolitical:lastPolitical,partitionRootsChecked:500,originalInputBlocksChecked:blocks.length,districtHashesChecked:districts.length,stationVectorsChecked:stations.length,
 originalChain:chain,manifestDigest:frozen.digest,aggregateDigest:result.digest,receiptsDigest:sha(bytes('receipts.json')),rangesDigest:sha(bytes('source-ranges.json')),
 aggregateCounts:result.counts,integrityChecks:['all counters reconcile','complete PN domain','disjoint contiguous native political rank ranges','all 1,000 roots independently match','50 duplicate receipts ignored','reverse ordering','gap incomplete','tamper blocked','conflicting replay blocked','misalignment blocked','real votes not accepted','invalid player counts blocked','empty valid vote undecided','BigInt strict-majority and two implementations agree'],
 nativeCensus:run.final,chunkedJS:{wallMs:timing.wallMs,cpuMs:timing.cpuMs,peakKiB:timing.maxRSSKiB,blockCpuMs:{p50:sorted[249],p95:sorted[474],max:sorted.at(-1)}},chunkedC:c,
 testDemosOnly:demos};
writeFileSync(out+'/verified.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,testDemosOnly:demos.map(x=>[x.key,x.demonstrationResult])}));

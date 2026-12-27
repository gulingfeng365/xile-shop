// Offline candidate only. No production D1, no signatures or activation.
// Uses the independently verified C38 historical eligibility rule and the
// already approved immutable 600k allocation. Private bitmaps contain no
// PN/name/household identifier, remain local, never public Git artifacts.
// Reconstructed eligibility, not observed voter registration or current work.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';
import {allocationResolver} from './world63-c38-compact-allocation.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),[catalogFile,allocationFile,planFile,auditFile,outDir]=process.argv.slice(2);
const sourceHash='1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65',allocationHash='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',rangePlanHash='12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116',cutoff=1799643629042,total=25000000,existing=600000,target=19176433;
const raw=readFileSync(catalogFile,'utf8'),allocation=JSON.parse(readFileSync(allocationFile,'utf8')),planJson=readFileSync(planFile,'utf8'),plan=JSON.parse(planJson),audit=JSON.parse(readFileSync(auditFile,'utf8'));
const verified=audit.archiveVerification,civic=audit.sourceCivic;if(sha(raw)!==sourceHash||sha(JSON.stringify(allocation))!==allocationHash||sha(planJson)!==rangePlanHash||verified.population!==total||verified.registered!==target||!verified.archiveSignature||!verified.stationSignature||!verified.packageHashMatches||verified.signedDirectoryScope!=='nationwide-referendum-only'||audit.sourcePins.cutoff_world_ms!==cutoff||civic.events!==0||civic.births!==0||civic.deceased!==0||civic.archiveFenceBirthHighWater!==0||civic.archiveFenceEventHighWater!==0||civic.archiveRevoked!==0||civic.archiveFenceDistricts!==8)throw Error('verified immutable history fence required');
if(raw.split('const profile=at(i,worldMs)').length!==3)throw Error('source projection anchors');
const projection='const head=household(i),personal=mix(i^key),home=mix(head^key^0x5246b35d),slot=i-head;const profile=Object.freeze({householdIndex:head,cid:null,adult:ageAt(born(personal,home,head,slot,epoch),worldMs)>=18,district:Math.floor(draw(home,2)*districtCount),aliveInBaseline:true})';
const projected=raw.replaceAll('const profile=at(i,worldMs)',projection),source=await import('data:text/javascript;base64,'+Buffer.from(projected).toString('base64')),full=await import(pathToFileURL(resolve(catalogFile)));
if(source.pins.schema!=='c38-census-1'||source.pins.total!==total||source.pins.officialVoting!==false||source.pins.liveState!==false)throw Error('wrong source');
const resolver=allocationResolver(allocation,plan.districts),districts=new Map(plan.districts.map(d=>[d.originDistrict,{...d}]));
const slices=allocation.groups.flatMap(g=>g.sourceRanges.map(([first,last])=>({first,last,district:g.originDistrict,admitted:g.admitted}))).sort((a,b)=>a.first-b.first);
const typedBuckets=new Map();let cursor=1,eligible=0,priorEligible=0,existingHouseholds=0,allHouseholds=0,sourceSamples=0,startTime=performance.now();
function addHousehold(start,size,eligibleCount,district,admitted){
 if(size<1||size>4||eligibleCount<0||eligibleCount>size)throw Error('household shape');
 eligible+=eligibleCount;allHouseholds++;
 if(admitted){priorEligible+=eligibleCount;existingHouseholds++;return}
 // 25-bit source ordinal + 2-bit size-minus-one. No PN, DOB or household ID.
 const key=size+':'+eligibleCount;let b=typedBuckets.get(key);if(!b){b={size,eligibleCount,chunks:[],current:new Uint32Array(65536),used:0,count:0};typedBuckets.set(key,b)}
 if(b.used===b.current.length){b.chunks.push(b.current);b.current=new Uint32Array(65536);b.used=0}
 b.current[b.used++]=((start-1)*4+size-1)>>>0;b.count++;
}
const fit=p=>p.adult&&p.aliveInBaseline&&p.district>=0&&p.district<8;
for(const x of slices){
 if(x.first!==cursor)throw Error('source gap/overlap');cursor=x.last+1;
 for(const i of new Set([x.first,x.last,Math.floor((x.first+x.last)/2)])){const a=source.read(i,cutoff).profile,b=full.read(i,cutoff).profile;if(a.householdIndex!==b.householdIndex||a.adult!==b.adult||a.district!==b.district||a.aliveInBaseline!==b.aliveInBaseline)throw Error('projection mismatch');sourceSamples++}
 const firstH=source.read(x.first,cutoff).profile.householdIndex,lastH=source.read(x.last,cutoff).profile.householdIndex;
 if(x.first>1&&source.read(x.first-1,cutoff).profile.householdIndex===firstH||x.last<total&&source.read(x.last+1,cutoff).profile.householdIndex===lastH)throw Error('approved household boundary split');
 let currentH=null,houseStart=0,size=0,eligibleCount=0,expected=x.first;
 for(let i=x.first;i<=x.last;i+=source.pins.shardSize)for(const row of source.range(i,Math.min(source.pins.shardSize,x.last-i+1),cutoff)){
  if(row.ordinal!==expected++||row.profile.householdIndex<currentH)throw Error('source sequence');
  if(currentH!==null&&row.profile.householdIndex!==currentH){addHousehold(houseStart,size,eligibleCount,x.district,x.admitted);size=0;eligibleCount=0}
  if(!size)houseStart=row.ordinal;currentH=row.profile.householdIndex;size++;if(fit(row.profile))eligibleCount++;
 }
 if(size) addHousehold(houseStart,size,eligibleCount,x.district,x.admitted);
 if(expected!==x.last+1)throw Error('source range incomplete');
}
if(cursor!==total+1||eligible!==target||priorEligible!==460429||existingHouseholds!==317487||districts.size!==296)throw Error('actual archive aggregates mismatch');
function option(name){const rows=new Map(plan.districts.map(d=>[d.originDistrict,{originDistrict:d.originDistrict,first:d.ordinalFirst,last:d.ordinalLast,newCount:0,eligibleCount:0,householdCount:0,bitmap:Buffer.alloc(Math.ceil((d.ordinalLast-d.ordinalFirst+1)/8))}]));return {name,rows,population:0,eligible:0,households:0};}
const exact=option('exact-total-19176433-whole-households'),allEligible=option('all-reconstructed-historical-eligible-whole-households');
function include(o,start,size,eligibleCount){
 let district=null;for(let i=0;i<size;i++){const x=resolver.fromSource(start+i);if(!x||x.admitted||district!==null&&district!==x.originDistrict)throw Error('source/family admission overlap');district=x.originDistrict;const row=o.rows.get(district),offset=x.formalOrdinal-row.first;if(offset<0||x.formalOrdinal>row.last)throw Error('district range');const byte=offset>>3,bit=1<<(offset&7);if(row.bitmap[byte]&bit)throw Error('duplicate new ordinal');row.bitmap[byte]|=bit;row.newCount++;o.population++}
 const row=o.rows.get(district);row.eligibleCount+=eligibleCount;row.householdCount++;o.eligible+=eligibleCount;o.households++;
}
// Preserve whole families. Prioritize historical eligibility density, then
// deterministic cohort key and frozen source order. Goal A exact total;
// goal B all eligible and their household members; neither is current voter fact.
let remaining=target-existing;
const buckets=[...typedBuckets.values()].sort((a,b)=>b.eligibleCount/b.size-a.eligibleCount/a.size||b.eligibleCount-a.eligibleCount||a.size-b.size);
for(const b of buckets){b.chunks.push(b.current.subarray(0,b.used));for(const chunk of b.chunks)for(const v of chunk){const houseStart=Math.floor(v/4)+1,size=(v%4)+1;if(size!==b.size)throw Error('household packing');if(b.eligibleCount>0)include(allEligible,houseStart,size,b.eligibleCount);if(size<=remaining){include(exact,houseStart,size,b.eligibleCount);remaining-=size}}}
if(remaining!==0||exact.population!==target-existing||allEligible.eligible!==target-priorEligible)throw Error('candidate objective not achieved');
mkdirSync(outDir,{recursive:true,mode:0o700});
for(const o of [exact,allEligible]){
 const rows=[...o.rows.values()].map(r=>({originDistrict:r.originDistrict,first:r.first,last:r.last,newCount:r.newCount,historicalEligibleCount:r.eligibleCount,households:r.householdCount,bitmapSha:sha(r.bitmap),bitmapHex:r.bitmap.toString('hex')}));
 const publicRows=rows.map(({bitmapHex,...r})=>r),bitmapRoot=sha(JSON.stringify(publicRows.map(r=>[r.originDistrict,r.first,r.last,r.newCount,r.historicalEligibleCount,r.households,r.bitmapSha])));
 const meta={format:'world63-c38-append-only-tranche-proposal-v1',mode:o.name,manifestId:'abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',rangePlanHash,allocationHash,sourceHash,historicalEligibilityRule:'c38-adult-resident/2; verified zero-event fence',cutoffWorldMs:cutoff,epochId:plan.epochId,epochAt:plan.epochAt,existingAdmitted:existing,newAdmitted:o.population,totalAdmitted:existing+o.population,existingHistoricalEligible:priorEligible,newHistoricalEligible:o.eligible,totalHistoricalEligible:priorEligible+o.eligible,additionalNoneligible:o.population-o.eligible,newHouseholds:o.households,existingHouseholds,allHouseholds,bitmapRoot,bitOrder:'lsb-first',districts:296,wholeHouseholds:true,sourceSamples,approvalRequired:true,cidCollisionSweepCompleted:false,productionWrites:0,actualIndividualVoterRegistrationKnown:false,actualWorkOrAssetsAuthorized:false};
 writeFileSync(join(outDir,o.name+'.private-bitmaps.json'),JSON.stringify({meta,rows}),{mode:0o600});writeFileSync(join(outDir,o.name+'.public-summary.json'),JSON.stringify({meta,rows:publicRows},null,2),{mode:0o600});
 console.log(JSON.stringify({...meta,elapsedMs:Math.round(performance.now()-startTime)}));
}

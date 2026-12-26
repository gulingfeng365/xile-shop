// Read-only, whole-household historical demand. No individual identities,
// private archive source, birth dates, or old/new district-person mapping output.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sha=x=>createHash('sha256').update(x).digest('hex'),[catalog,allocation,audit,output]=process.argv.slice(2);
if(!catalog||!allocation||!audit||!output)throw Error('verified source, allocation, signed archive audit and aggregate output required');
const sourceHash='1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65',allocationHash='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',cutoff=1799643629042;
const raw=readFileSync(catalog,'utf8'),a=JSON.parse(readFileSync(audit,'utf8')),plan=JSON.parse(readFileSync(allocation,'utf8'));
const verified=a.archiveVerification,civic=a.sourceCivic;
if(sha(raw)!==sourceHash||sha(JSON.stringify(plan))!==allocationHash||a.catalog.sha256!==sourceHash||a.sourcePins.cutoff_world_ms!==cutoff||!verified.archiveSignature||!verified.stationSignature||!verified.packageHashMatches||verified.population!==25000000||verified.registered!==19176433||verified.signedDirectoryScope!=='nationwide-referendum-only'||civic.events!==0||civic.births!==0||civic.deceased!==0||civic.archiveFenceBirthHighWater!==0||civic.archiveFenceEventHighWater!==0||civic.archiveRevoked!==0||civic.archiveFenceDistricts!==8)throw Error('verified archive/source fence required');
if(raw.split('const profile=at(i,worldMs)').length!==3)throw Error('projection anchors');
const projection='const head=household(i),personal=mix(i^key),home=mix(head^key^0x5246b35d),slot=i-head;const profile=Object.freeze({householdIndex:head,cid:null,adult:ageAt(born(personal,home,head,slot,epoch),worldMs)>=18,district:Math.floor(draw(home,2)*districtCount),aliveInBaseline:true})';
// Directly executes exact source ordering, eligibility sampling, household,
// ageAt/born/calendar and old district functions; avoids constructing unused
// names, income, affiliation, birth timestamp output or other profile fields.
// aliveInBaseline is true only because the signed fence has zero deaths/events.
const projected=raw.replaceAll('const profile=at(i,worldMs)',projection);
const {read,range,pins}=await import('data:text/javascript;base64,'+Buffer.from(projected).toString('base64'));
const full=await import(pathToFileURL(resolve(catalog)));
if(pins.schema!=='c38-census-1'||pins.total!==25000000||pins.liveState!==false||pins.officialVoting!==false)throw Error('scope');
const all=[];const zero=()=>({people:0,households:0,bySize:{},eligiblePeople:0,eligibleHouseholds:0,peopleInEligibleHouseholds:0,eligibleHouseholdsBySize:{},eligiblePeopleByHouseholdSize:{},eligiblePerHouseholdCounts:{}});
const dists=new Map();
for(const g of plan.groups){if(!dists.has(g.originDistrict))dists.set(g.originDistrict,{district:g.originDistrict,all:zero(),admitted600k:zero()});for(const [first,last] of g.sourceRanges)all.push([first,last,g.originDistrict,g.admitted]);}
all.sort((a,b)=>a[0]-b[0]);let cursor=1,nSamples=0,started=performance.now();
const fit=p=>p.adult&&p.aliveInBaseline&&p.district>=0&&p.district<8;
for(const [first,last,district,admitted] of all){
 if(first!==cursor)throw Error('source domain gap/overlap');cursor=last+1;
 for(const n of new Set([first,last,Math.floor((first+last)/2)])){
  const a=read(n,cutoff).profile,b=full.read(n,cutoff).profile;
  if(a.householdIndex!==b.householdIndex||a.adult!==b.adult||a.district!==b.district||a.aliveInBaseline!==b.aliveInBaseline)throw Error('projection mismatch');nSamples++
 }
 const [head,tail]=[read(first,cutoff).profile.householdIndex,read(last,cutoff).profile.householdIndex];
 if(first>1&&read(first-1,cutoff).profile.householdIndex===head||last<pins.total&&read(last+1,cutoff).profile.householdIndex===tail)throw Error('household split between formal districts or admission cohorts');
 const d=dists.get(district),targets=admitted?[d.all,d.admitted600k]:[d.all];
 let h=null,size=0,eligible=0,expect=first;
 const flush=()=>{if(size<1||size>4||eligible>size)throw Error('invalid house');for(const t of targets){t.people+=size;t.households++;t.bySize[size]=(t.bySize[size]||0)+1;t.eligiblePeople+=eligible;if(eligible){t.eligibleHouseholds++;t.peopleInEligibleHouseholds+=size;t.eligibleHouseholdsBySize[size]=(t.eligibleHouseholdsBySize[size]||0)+1;t.eligiblePeopleByHouseholdSize[size]=(t.eligiblePeopleByHouseholdSize[size]||0)+eligible;t.eligiblePerHouseholdCounts[eligible]=(t.eligiblePerHouseholdCounts[eligible]||0)+1;}}};
 for(let i=first;i<=last;i+=pins.shardSize)for(const r of range(i,Math.min(pins.shardSize,last-i+1),cutoff)){
  if(r.ordinal!==expect++||r.profile.householdIndex<h)throw Error('source ordinal sequence');
  if(h!==null&&h!==r.profile.householdIndex){flush();size=0;eligible=0;}h=r.profile.householdIndex;size++;if(fit(r.profile))eligible++;
 }
 if(expect!==last+1||h!==tail)throw Error('incomplete range');flush();
}
if(cursor!==25000001||dists.size!==296)throw Error('domain mismatch');
const rows=[...dists.values()].sort((a,b)=>a.district.localeCompare(b.district)),stats={all:zero(),admitted600k:zero()};
for(const d of rows)for(const key of ['all','admitted600k']){
 const row=d[key],s=stats[key];
 if(Object.entries(row.bySize).reduce((a,[k,v])=>a+Number(k)*v,0)!==row.people||Object.values(row.bySize).reduce((a,b)=>a+b,0)!==row.households||Object.entries(row.eligibleHouseholdsBySize).reduce((a,[k,v])=>a+Number(k)*v,0)!==row.peopleInEligibleHouseholds||Object.values(row.eligibleHouseholdsBySize).reduce((a,b)=>a+b,0)!==row.eligibleHouseholds||Object.values(row.eligiblePeopleByHouseholdSize).reduce((a,b)=>a+b,0)!==row.eligiblePeople||Object.entries(row.eligiblePerHouseholdCounts).reduce((a,[k,v])=>a+Number(k)*v,0)!==row.eligiblePeople)throw Error('district conservation');
 for(const [k,v] of Object.entries(row)){if(typeof v==='number')s[k]+=v;else for(const [j,count] of Object.entries(v))s[k][j]=(s[k][j]||0)+count;}
}
if(stats.all.people!==25000000||stats.all.eligiblePeople!==19176433||stats.admitted600k.people!==600000||stats.admitted600k.households!==317487||stats.admitted600k.eligiblePeople!==460429)throw Error('signed archive total or admitted600k exact conservation mismatch');
const result={definition:'c38-historical-eligibility-household-housing-v1',cutoffWorldMs:cutoff,sourceHash,allocationHash,signedArchiveManifest:a.sourcePins.manifest,censusManifest:a.sourcePins.census_manifest,eligibilityRule:'c38-adult-resident/2; zero death/birth/event/revocation fence; source adult, alive, old district 0..7',scopeNote:'Reconstructed historical eligibility matches the signed archive aggregate; per-person registration or vote is not obtained. New World63 district allocation is separately approved model geography, not historical station address. No new admission, formal kin/legal title or current resident status inferred.',districts:rows,stats,verification:{exactFullDomain:25000000,sourceRangeCount:all.length,projectionComparedToOriginalSamples:nSamples,wholeHouseholdCrossRangeSplits:0,sourceEligibilityMatchesArchiveAggregate:true,admitted600kMatchesPriorFullSource:true,elapsedMs:Math.round(performance.now()-started)},formalHousingRights:null,actualResidencesAssigned:false,formalPopulationAdded:0,writes:0};
writeFileSync(output,JSON.stringify(result,null,2));console.log(JSON.stringify({...result,districts:undefined}));

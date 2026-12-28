// Offline aggregate only. Explicitly supplied authorized private C38 catalog
// and independently queried formal active manifest/range snapshot. No network,
// source identity export, new alias, production write or legal job proof.
// Usage: node tools/world63-c38-public-service-age-cohort.mjs SNAPSHOT_JSON LOCAL_AUTHORIZED_PRIVATE_CATALOG
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';
import {bridgeHash} from '../development/society/world63-c38-identity-bridge.mjs';
import {ageFromC38Birth,C38_CATALOG_MANIFEST} from '../development/society/world63-c38-origin-identity-read.mjs';
import {populationIndexInfo} from '../development/society/world63-pop-generated-index.mjs';
const {snapshot:s,actual:a}=JSON.parse(process.argv[2]??'{}'),sourcePath=process.argv[3];
const sha=x=>createHash('sha256').update(x).digest('hex'),h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),nat=x=>Number.isSafeInteger(x)&&x>=0;
if(s?.active!==1||s.generatedAdmitted!==600000||s.linkedOld!==0||!nat(s.processedWorldMs)||!nat(s.worldVersion)||!nat(s.epochAt)||!h(s.manifestId)||!h(s.allocationHash)||
 a?.meta?.manifest_id!==s.manifestId||a.meta.allocation_hash!==s.allocationHash||a.meta.catalogManifest!==C38_CATALOG_MANIFEST||!nat(a.meta.cutoffWorldMs)||a.meta.cutoffWorldMs>s.processedWorldMs||a.districts?.length!==296)throw Error('active formal C38 approved snapshot required');
const sourceSha=sha(readFileSync(sourcePath));if(sourceSha!=='1cd1c89392b2e54cab6cdd22c7639885411277ee21837f6c7a81cce1ad7a9d65')throw Error('unverified private source catalog bytes');
const allocation=JSON.parse(readFileSync(new URL('../development/society/world63-c38-allocation-proposal-R530.json',import.meta.url),'utf8'));
if(await bridgeHash(allocation)!==s.allocationHash||allocation.admitted!==600000||allocation.population!==25000000)throw Error('approved allocation hash mismatch');
const {default:source}=await import(pathToFileURL(sourcePath).href);if(source?.pins?.manifestDigest!==a.meta.catalogManifest||source.pins.liveState!==false||source.pins.schema!=='c38-census-1'||source.pins.total!==25000000||typeof source.read!=='function')throw Error('private catalog provenance mismatch');
const buckets=['age0to5','age6to11','age12to14','age15to17','age18to22','age23to64','age65plus','unknown'],empty=()=>Object.fromEntries(buckets.map(k=>[k,0]));
const bucket=n=>n===null?'unknown':n<=5?'age0to5':n<=11?'age6to11':n<=14?'age12to14':n<=17?'age15to17':n<=22?'age18to22':n<=64?'age23to64':'age65plus';
const baseline=populationIndexInfo().districts,expected=new Map(a.districts.map(d=>[d.district,d.admitted])),rows=new Map(baseline.map(d=>[d.district,{district:d.district,city:d.city,admitted:0,age:empty()}])),totals=empty();
if(expected.size!==296||baseline.some(d=>!nat(expected.get(d.district))))throw Error('actual district count mismatch');
const seenGroups=new Set(),ranges=[];for(const g of allocation.groups.filter(x=>x.admitted===true)){
 if(!rows.has(g.originDistrict)||seenGroups.has(g.originDistrict)||!Array.isArray(g.sourceRanges))throw Error('duplicate admitted district');seenGroups.add(g.originDistrict);
 for(const r of g.sourceRanges){if(!Array.isArray(r)||r.length!==2||!nat(r[0])||!nat(r[1])||r[0]<1||r[1]<r[0]||r[1]>25000000)throw Error('bad admitted source range');ranges.push({district:g.originDistrict,first:r[0],last:r[1]})}
}
ranges.sort((x,y)=>x.first-y.first);let prior=0;for(const r of ranges){if(r.first<=prior)throw Error('source ordinal collision');prior=r.last}
const start=performance.now();let count=0;
for(const i of ranges){
 const d=rows.get(i.district);
 for(let ord=i.first;ord<=i.last;ord++){
  const r=source.read(ord,a.meta.cutoffWorldMs),p=r?.profile,archAge=ageFromC38Birth(p?.birthMs,a.meta.cutoffWorldMs);
  if(r?.ordinal!==ord||r.worldMs!==a.meta.cutoffWorldMs||r.total!==25000000||r.schema!=='c38-census-1'||p?.cid!==r.uid||archAge===null||archAge!==p.age)throw Error('historical private source row failed verification');
  const k=bucket(ageFromC38Birth(p.birthMs,s.processedWorldMs));d.age[k]++;d.admitted++;totals[k]++;count++;
 }
}
if(count!==600000||[...rows.values()].some(d=>d.admitted!==expected.get(d.district)||buckets.reduce((n,k)=>n+d.age[k],0)!==d.admitted))throw Error('official admitted range count mismatch');
const result={source:'approved-C38-historical-birth-derived-age-at-processed-world-snapshot',scope:'admitted-processed-world-age-planning-only',notLiveClockReceipt:true,notEmploymentQualification:true,productionWrites:0,addedPopulation:0,manifestId:s.manifestId,allocationHash:s.allocationHash,rangePlanHash:s.rangePlanHash,sourceCatalogManifest:a.meta.catalogManifest,sourceCatalogSha256:sourceSha,sourceArchiveCutoffWorldMs:a.meta.cutoffWorldMs,epochId:s.epochId,epochAt:s.epochAt,worldVersion:s.worldVersion,processedWorldMs:s.processedWorldMs,verifiedAdmitted:count,verifiedDistricts:rows.size,age:totals,potentialPrimary:totals.age6to11,potentialLowerSecondary:totals.age12to14,potentialUpperSecondary:totals.age15to17,potentialOptionalTertiaryAgeBand:totals.age18to22,potentialAdultResidents:totals.age18to22+totals.age23to64+totals.age65plus,actualEnrollments:null,actualEmployment:null,actualAttendance:null,districts:[...rows.values()],elapsedMs:Math.round(performance.now()-start)};
console.log(JSON.stringify(result));

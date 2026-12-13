// Test-only bridge: frozen manifest -> 500 sealed, isolated, NPC-only receipts.
import {createPopulation,SCHEMA} from '../../v40/pop-bench/civ38/pop/index.mjs';
import {derive,rules,cid} from '../../v40/pop-bench/civ38/vote/model.mjs';
import {freeze,sealBlock,aggregate} from '../civic-frozen/manifest.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import assert from 'node:assert/strict';
const begin=performance.now(),initial=process.cpuUsage(),out=process.env.OUT||'results';
const read=name=>JSON.parse(readFileSync(out+'/'+name));
const write=(name,obj)=>{const tmp=out+'/'+name+'.tmp';writeFileSync(tmp,JSON.stringify(obj,null,2)+'\n',{flush:true});renameSync(tmp,out+'/'+name)};
const sha=x=>createHash('sha256').update(x).digest('hex');
const source=file=>sha(readFileSync(new URL(file,import.meta.url)));
const {cfg,stamp}=read('manifest.json'),{charter,size,seed,epochMs}=cfg;
assert.equal(sha(JSON.stringify(cfg)),stamp);
assert.equal(source('../../v40/pop-bench/civ38/pop/index.mjs'),cfg.source.population);
assert.equal(source('../../v40/pop-bench/civ38/vote/model.mjs'),cfg.source.vote);
const pop=createPopulation({size,seed,epochMs,districtCount:8});
assert.deepEqual(charter,rules({population:pop,worldMs:charter.worldMs,kind:'referendum',id:charter.id,seed:charter.seed,question:charter.question,quorumBp:0}));
const {explain}=derive(charter);
const spec={profile:{schema:SCHEMA,seed,fingerprint:pop.fingerprint,size,epochMs,source:cfg.source.population,
    cohort:'all native political tier in ascending one-based PN order',eligibility:'alive and age >=18 at worldMs; no synthetic death events'},
 policy:{charter,source:cfg.source.vote,format:'PN-LE-v1',eligibility:'per political: id U32, age U8, district U8, station U8, eligible U8',
   ballot:'per registered: id U32, turnoutBP U16, preference I8, party I8, decision I8; -2 absent, -1 invalid, 0 yes, 1 no'}};
const chunkSize=50_000;
const manifest=freeze({electionId:charter.id,seedVersion:'c38-xile-v1',eligibilityVersion:'political-age18-v1',
 policyDigest:sha(JSON.stringify(spec.policy)),profileDigest:sha(JSON.stringify(spec.profile)),beginWorldMs:charter.worldMs,
 endWorldMs:charter.worldMs+86400000,npcSize:cfg.target,chunkSize,scope:'isolated'});
write('input-spec.json',spec);write('frozen.json',manifest);
const k=parseInt(sha(SCHEMA+'|'+seed).slice(0,8),16);
function mix(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0}
function isPolitical(i){const f=mix(mix(i^k)+Math.imul(6,0x9e3779b9))/4294967296;return f>=.04&&f<.70}
let who=0;
const eligibility=Buffer.allocUnsafe(8*chunkSize),ballot=Buffer.allocUnsafe(9*chunkSize);
const receipts=[],mapping=[],timing=[];
for(const range of manifest.ranges){
 const from=performance.now(),usage=process.cpuUsage();
 const counts={registered:0,yes:0,no:0,invalid:0,blank:0,notCast:0};
 const start=who;let firstMember=0,e=0,b=0;
 for(let rank=range.first;rank<range.lastExclusive;rank++){
  while(!isPolitical(who)){if(++who>=size)throw Error('out of source');}
  let x=pop.at(who, charter.worldMs);
  who++;
  if(!firstMember)firstMember=who;
  if(x.tier!=='political'||x.index!==who-1||x.cid!==cid(who)||x.registerable!==(x.alive&&x.age>=18))throw Error('invalid selection');
  eligibility.writeUInt32LE(who,e);eligibility[e+4]=x.age;eligibility[e+5]=x.district;eligibility[e+6]=x.station;eligibility[e+7]=+x.registerable;e+=8;
  if(!x.registerable)continue;
  const t=Math.round(x.turnout*10000),p=Math.round(x.preference*100),v=explain(who,t,p,x.party).pick;
  counts.registered++;
  switch(v){case -2:counts.notCast++;break;case -1:counts.invalid++;break;case 0:counts.yes++;break;case 1:counts.no++;break;default:throw Error('choice')}
  ballot.writeUInt32LE(who,b);ballot.writeUInt16LE(t,b+4);ballot.writeInt8(p,b+6);ballot.writeInt8(x.party,b+7);ballot.writeInt8(v,b+8);b+=9;
 }
 const row=sealBlock(manifest,{...range,manifestDigest:manifest.digest,source:'political-npc',officialAgentCount:0,runKey:'c38-m47-pn-v1-'+range.ordinal,
    eligibilityRoot:sha(eligibility.subarray(0,e)),ballotRoot:sha(ballot.subarray(0,b)),counts});
 receipts.push(row);
 mapping.push({...range,sourceFirstIndex:start,sourceLastIndexExclusive:who,firstMemberPN:firstMember,lastMemberPN:who});
 const cpu=process.cpuUsage(usage);timing.push({ordinal:range.ordinal,elapsedMs:+(performance.now()-from).toFixed(3),cpuMs:(cpu.user+cpu.system)/1000,maxRSSKiB:process.resourceUsage().maxRSS});
 if(receipts.length%100===0)console.error({at:receipts.length,who,...timing.at(-1)});
}
assert.equal(who,size);
const result=aggregate(manifest,receipts),original=read('run.json');
for(const [k,v] of Object.entries(result.counts))assert.equal(v,k==='blank'?0:original.total[k==='notCast'?'abstain':k]);
write('receipts.json',receipts);write('source-ranges.json',mapping);write('aggregate.json',result);
const used=process.cpuUsage(initial);
const timingReport={manifestModule:source('../civic-frozen/manifest.mjs'),runner:source('./partition.mjs'),node:process.version,
 wallMs:+(performance.now()-begin).toFixed(3),cpuMs:(used.user+used.system)/1000,maxRSSKiB:process.resourceUsage().maxRSS,steps:timing};
write('timing.json',timingReport);
console.log(JSON.stringify({...timingReport,steps:timing.length,result}));

// Offline census / referendum throughput. Only fictional CIV38 identities. No SQL or network.
import {createPopulation,TIERS,SCHEMA} from '../../v40/pop-bench/civ38/pop/index.mjs';
import {derive,rules,cid,invalid,nonvoter} from '../../v40/pop-bench/civ38/vote/model.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const start=performance.now(),cpu=process.cpuUsage(),out=process.env.OUT || 'results';
mkdirSync(out,{recursive:true});
const write=(name,obj)=>{const tmp=out+'/'+name+'.tmp';writeFileSync(tmp,JSON.stringify(obj,null,2)+'\n',{flag:'w',flush:true});renameSync(tmp,out+'/'+name)};
const digest=x=>createHash('sha256').update(x).digest('hex'),source=name=>digest(readFileSync(new URL(name,import.meta.url)));
const target=25_000_000,seed='xile-v1',block=250_000,worldMs=Date.UTC(2026,11,13);
// Prepass counts native tiers only, selecting a population size. Final results
// always come from actual createPopulation().at() for the complete source range.
const k=Number.parseInt(digest(SCHEMA+'|'+seed).slice(0,8),16);
function mix(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0}
let size=0;
for(let n=0;n<target;size++){
 if(size>=40_000_000)throw Error('population ceiling');
 const y=mix(mix(size^k)+Math.imul(6,0x9e3779b9))/4294967296;
 if(y>=.04&&y<.70)n++;
}
const pop=createPopulation({size,seed,epochMs:Date.UTC(2026,0,1),districtCount:8});
const charter=rules({population:pop,worldMs,kind:'referendum',id:'xile-stream-25m-01',seed:'silver-01',
 question:'是否通过虚构社区方案 A？',quorumBp:0});
const cfg={mode:'offline-political-tier-only',SCHEMA,seed,epochMs:pop.epochMs,target,size,block,tiers:TIERS,charter,
 selection:'Only native political tier. No context events, no real people. Synthetic binary preference fixture; no semantic inference.',
 format:'12-byte LE: who:u32,station:u8,age:u8,turnoutBP:u16,pref:i8,party:i8,pick:i8,alive:u8; -3 ineligible,-2 abstain,-1 invalid,0 yes,1 no',
 source:{population:source('../../v40/pop-bench/civ38/pop/index.mjs'),vote:source('../../v40/pop-bench/civ38/vote/model.mjs'),runner:source('./census.mjs')}};
const stamp=digest(JSON.stringify(cfg)),{explain}=derive(charter);
const measure=()=>{const c=process.cpuUsage(cpu);return {elapsedMs:+(performance.now()-start).toFixed(3),cpuMs:(c.user+c.system)/1000,userMs:c.user/1000,sysMs:c.system/1000,peakKiB:process.resourceUsage().maxRSS}};
console.error({size,target,stamp,prepass:measure()});
write('manifest.json',{stamp,cfg});
const zeros=()=>({political:0,underage:0,deceased:0,registered:0,abstain:0,cast:0,invalid:0,valid:0,yes:0,no:0});
function count(t,w){
 t.political++;
 if(w===-3){t.underage++;return}
 t.registered++;
 if(w===nonvoter){t.abstain++;return}
 t.cast++;
 if(w===invalid){t.invalid++;return}
 t.valid++;
 if(w===0)t.yes++;else if(w===1)t.no++;else throw Error('pick');
}
const entry=()=>({stats:zeros(),hash:createHash('sha256'),buf:Buffer.allocUnsafe(4096*12),off:0});
const add=(s,r)=>{s.buf.set(r,s.off);s.off+=12;if(s.off===s.buf.length){s.hash.update(s.buf);s.off=0}};
const finish=s=>({stats:s.stats,sha256:s.hash.update(s.buf.subarray(0,s.off)).digest('hex')});
const total=zeros(),tiers=Object.fromEntries(TIERS.map(t=>[t,0]));
const stations=Array.from({length:128},zeros),districts=Array.from({length:8},entry);
const data=Buffer.allocUnsafe(12),bits=new Uint8Array(Math.ceil(size/8)),batches=[];
let previous=0,chain=stamp,visited=0;
const prepared=measure();
for(let lo=1;lo<=size;lo+=block){
 const hi=Math.min(size,lo+block-1),s=entry(),before=measure();
 for(let who=lo;who<=hi;who++){
  const p=pop.at(who-1,worldMs);
  if(p.index!==visited||p.type!=='npc'||p.cid!==cid(who)||p.station>>>4!==p.district||!(p.tier in tiers))throw Error('identity');
  ++visited;++tiers[p.tier];
  if(p.tier!=='political')continue;
  const i=who-1,j=i>>>3,mask=1<<(i&7);
  if(who<=previous||bits[j]&mask)throw Error('duplicate');
  previous=who;bits[j]|=mask;
  if(!p.alive||p.registerable!==(p.age>=18))throw Error('fixture eligibility');
  const t=Math.round(p.turnout*10000),pref=Math.round(p.preference*100);
  const w=p.registerable?explain(who,t,pref,p.party).pick:-3;
  data.writeUInt32LE(who,0);data[4]=p.station;data[5]=p.age;data.writeUInt16LE(t,6);data.writeInt8(pref,8);data.writeInt8(p.party,9);data.writeInt8(w,10);data[11]=Number(p.alive);
  const d=districts[p.district];
  count(total,w);count(s.stats,w);count(d.stats,w);count(stations[p.station],w);add(s,data);add(d,data);
 }
 const rec={lo,hi,...finish(s)};
 chain=digest(chain+'|'+lo+'|'+hi+'|'+rec.sha256);
 const after=measure();
 batches.push({...rec,chain,elapsedMs:+(after.elapsedMs-before.elapsedMs).toFixed(3),cpuMs:+(after.cpuMs-before.cpuMs).toFixed(3),peakKiB:after.peakKiB});
 if(batches.length%20===0)console.error({hi,political:total.political,...after});
}
let distinct=0;
for(let byte of bits)for(;byte;byte&=byte-1)distinct++;
assert.equal(visited,size);assert.equal(distinct,target);assert.equal(tiers.political,target);
assert.equal(total.political,target);assert.equal(previous,size);
const regions=districts.map(finish);
for(const group of [batches.map(x=>x.stats),regions.map(x=>x.stats),stations]){
 for(const [k,n] of Object.entries(total))assert.equal(group.reduce((a,b)=>a+b[k],0),n);
 for(const t of group){
  assert.equal(t.political,t.underage+t.deceased+t.registered);assert.equal(t.registered,t.abstain+t.cast);
  assert.equal(t.cast,t.invalid+t.valid);assert.equal(t.valid,t.yes+t.no);
 }
}
write('blocks.json',batches);write('districts.json',regions);write('stations.json',stations);
const report={node:process.version,stamp,chain,blocks:batches.length,visited,tiers,distinct,duplicates:total.political-distinct,seenBytes:bits.length,
 total,realPlayers:0,nominalCurrencyWrites:0,sqlRows:0,packedRecordHashBytes:total.political*12,prepared,final:measure(),sourceFingerprint:pop.fingerprint};
write('run.json',report);console.log(JSON.stringify(report));
